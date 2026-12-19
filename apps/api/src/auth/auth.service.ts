import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { provisionTenantDefaults } from '../institutions/defaults';
import { sanitizeUser } from '../common/utils/sanitize';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { generateRefreshToken, hashRefreshToken } from './token-utils';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async signup(dto: SignupDto, meta: RequestMeta) {
    const email = dto.adminEmail.toLowerCase();
    const slug = await this.uniqueSlug(dto.slug ?? dto.institutionName);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const [firstName, ...rest] = dto.fullName.trim().split(/\s+/);
    const lastName = rest.join(' ') || '';

    const { institution, user } = await this.prisma.$transaction(async (tx) => {
      const createdInstitution = await tx.institution.create({
        data: { name: dto.institutionName, slug },
      });
      // A tenant without categories cannot raise a single ticket, so the starter
      // set is provisioned inside the same transaction — never partially.
      await provisionTenantDefaults(tx, createdInstitution.id);
      const createdUser = await tx.user.create({
        data: {
          institutionId: createdInstitution.id,
          email,
          passwordHash,
          role: Role.ADMIN,
          firstName,
          lastName,
          fullName: dto.fullName.trim(),
        },
      });
      return { institution: createdInstitution, user: createdUser };
    });

    const tokens = await this.issueTokens(user, meta);
    return { institution, user: sanitizeUser(user), ...tokens };
  }

  async login(dto: LoginDto, meta: RequestMeta) {
    const email = dto.email.toLowerCase();
    const code = dto.institutionCode?.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: {
        email,
        deletedAt: null,
        // The same email can exist at two institutions; the code picks between
        // them. A wrong code falls through to the same 401 as a wrong password,
        // so it cannot be used to probe which institutions an email belongs to.
        ...(code ? { institution: { slug: code } } : {}),
      },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    const tokens = await this.issueTokens(user, meta);
    return { user: sanitizeUser(user), ...tokens };
  }

  /**
   * Rotates a refresh token. Presenting an already-revoked token is treated as
   * reuse: every session for that user is revoked.
   */
  async refresh(rawToken: string, meta: RequestMeta): Promise<AuthTokens> {
    const tokenHash = hashRefreshToken(rawToken);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (session.revokedAt) {
      // Reuse detection — revoke everything for this user.
      await this.prisma.session.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.warn(
        `Refresh token reuse detected for user ${session.userId}; all sessions revoked`,
      );
      throw new UnauthorizedException('Refresh token reuse detected');
    }
    if (session.expiresAt.getTime() < Date.now()) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token expired');
    }
    if (!session.user.isActive || session.user.deletedAt) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const user = session.user;
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(user, meta);
  }

  async logout(rawToken: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: { institution: true, department: true },
    });
    if (!user) throw new UnauthorizedException('User no longer exists');
    return sanitizeUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');
    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      // Force re-login everywhere else.
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async updateMe(userId: string, dto: UpdateMeDto) {
    const data: Prisma.UserUpdateInput = { ...dto };
    if (dto.firstName !== undefined || dto.lastName !== undefined) {
      const current = await this.prisma.user.findUnique({
        where: { id: userId },
      });
      const firstName = dto.firstName ?? current.firstName;
      const lastName = dto.lastName ?? current.lastName;
      data.fullName = `${firstName} ${lastName}`.trim();
    }
    const user = await this.prisma.user.update({ where: { id: userId }, data });
    return sanitizeUser(user);
  }

  private async issueTokens(
    user: User,
    meta: RequestMeta,
  ): Promise<AuthTokens> {
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        role: user.role,
        institutionId: user.institutionId,
        email: user.email,
      },
      {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.configService.get<string>('JWT_ACCESS_TTL', '15m'),
      },
    );

    const refreshToken = generateRefreshToken();
    const ttlDays = Number(
      this.configService.get<string>('JWT_REFRESH_TTL_DAYS', '30'),
    );
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(refreshToken),
        userAgent: meta.userAgent,
        ip: meta.ip,
        expiresAt,
      },
    });
    return { accessToken, refreshToken };
  }

  private async uniqueSlug(desired: string): Promise<string> {
    const base =
      desired
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50) || 'institution';
    let slug = base;
    let suffix = 2;
    for (;;) {
      const existing = await this.prisma.institution.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!existing) return slug;
      slug = `${base}-${suffix++}`;
      if (suffix > 100) {
        throw new ConflictException('Could not derive a unique slug');
      }
    }
  }
}
