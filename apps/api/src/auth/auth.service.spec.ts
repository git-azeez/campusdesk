import { Test } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { generateRefreshToken, hashRefreshToken } from './token-utils';

interface SessionRow {
  id: string;
  userId: string;
  tokenHash: string;
  revokedAt: Date | null;
  expiresAt: Date;
  user: Record<string, unknown>;
}

function buildSessionStore() {
  const sessions = new Map<string, SessionRow>();
  let seq = 0;
  return {
    sessions,
    prismaMock: {
      session: {
        findUnique: jest.fn(
          async ({ where }: { where: { tokenHash: string } }) =>
            sessions.get(where.tokenHash) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `s${++seq}`,
            userId: data.userId as string,
            tokenHash: data.tokenHash as string,
            revokedAt: null,
            expiresAt: data.expiresAt as Date,
            user: testUser,
          } as SessionRow;
          sessions.set(row.tokenHash, row);
          return row;
        }),
        update: jest.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Record<string, unknown>;
          }) => {
            const row = [...sessions.values()].find((s) => s.id === where.id);
            Object.assign(row, data);
            return row;
          },
        ),
        updateMany: jest.fn(
          async ({
            where,
            data,
          }: {
            where: Record<string, unknown>;
            data: Record<string, unknown>;
          }) => {
            let count = 0;
            for (const s of sessions.values()) {
              const matches =
                (where.tokenHash === undefined ||
                  s.tokenHash === where.tokenHash) &&
                (where.userId === undefined || s.userId === where.userId) &&
                (where.revokedAt === undefined ||
                  (where.revokedAt === null && s.revokedAt === null));
              if (matches) {
                Object.assign(s, data);
                count++;
              }
            }
            return { count };
          },
        ),
      },
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    },
  };
}

const testUser: Record<string, unknown> = {
  id: 'user1',
  institutionId: 'inst1',
  email: 'a@b.c',
  role: Role.STUDENT,
  isActive: true,
  deletedAt: null,
  passwordHash: 'x',
};

describe('refresh token hashing', () => {
  it('generates 64-char hex tokens', () => {
    const token = generateRefreshToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(generateRefreshToken()).not.toBe(token);
  });

  it('hashes deterministically to sha256 hex', () => {
    const token = 'abc123';
    expect(hashRefreshToken(token)).toBe(
      '6ca13d52ca70c883e0f0bb101e425a89e8624de51db2d2392593af6a84118090',
    );
    expect(hashRefreshToken(token)).toHaveLength(64);
  });
});

describe('AuthService refresh rotation + reuse detection', () => {
  let service: AuthService;
  let store: ReturnType<typeof buildSessionStore>;

  beforeEach(async () => {
    store = buildSessionStore();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: store.prismaMock },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn(async () => 'access-token') },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: string) =>
              key === 'JWT_REFRESH_TTL_DAYS' ? '30' : (fallback ?? 'secret'),
            ),
          },
        },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  async function seedSession(): Promise<string> {
    const raw = generateRefreshToken();
    await store.prismaMock.session.create({
      data: {
        userId: 'user1',
        tokenHash: hashRefreshToken(raw),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    return raw;
  }

  it('rotates: old token is revoked, new token works', async () => {
    const first = await seedSession();
    const rotated = await service.refresh(first, {});
    expect(rotated.accessToken).toBe('access-token');
    expect(rotated.refreshToken).not.toBe(first);

    // old token is revoked in the store
    const oldRow = store.sessions.get(hashRefreshToken(first));
    expect(oldRow.revokedAt).toBeInstanceOf(Date);
    // new token is stored hashed only
    expect(store.sessions.has(rotated.refreshToken)).toBe(false);
    expect(store.sessions.has(hashRefreshToken(rotated.refreshToken))).toBe(
      true,
    );

    // the rotated token can be used again
    await expect(
      service.refresh(rotated.refreshToken, {}),
    ).resolves.toBeDefined();
  });

  it('reuse detection: presenting a revoked token revokes ALL sessions', async () => {
    const first = await seedSession();
    const rotated = await service.refresh(first, {});

    await expect(service.refresh(first, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // every session for the user is now revoked, including the fresh one
    for (const s of store.sessions.values()) {
      expect(s.revokedAt).toBeInstanceOf(Date);
    }
    await expect(
      service.refresh(rotated.refreshToken, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects unknown and expired tokens', async () => {
    await expect(
      service.refresh('not-a-real-token', {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const raw = generateRefreshToken();
    await store.prismaMock.session.create({
      data: {
        userId: 'user1',
        tokenHash: hashRefreshToken(raw),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    await expect(service.refresh(raw, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('logout revokes the presented token only', async () => {
    const a = await seedSession();
    const b = await seedSession();
    await service.logout(a);
    expect(store.sessions.get(hashRefreshToken(a)).revokedAt).toBeInstanceOf(
      Date,
    );
    expect(store.sessions.get(hashRefreshToken(b)).revokedAt).toBeNull();
  });
});
