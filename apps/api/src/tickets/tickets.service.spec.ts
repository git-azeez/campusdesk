import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TicketsService } from './tickets.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { Role } from '@prisma/client';

/**
 * Verifies atomic ref generation: Institution.ticketSeq is incremented inside
 * the same transaction as the ticket insert and formatted CD-<year>-<5 digits>.
 */
describe('TicketsService.create — ref generation', () => {
  const student: AuthUser = {
    sub: 'student1',
    role: Role.STUDENT,
    institutionId: 'inst1',
    email: 's@x',
  };

  function buildService(nextSeq: number) {
    const created: Record<string, unknown>[] = [];
    const txMock = {
      institution: {
        update: jest.fn(async () => ({ id: 'inst1', ticketSeq: nextSeq })),
      },
      ticket: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: 'ticket1', status: 'OPEN', ...data };
          created.push(row);
          return row;
        }),
      },
      ticketEvent: { create: jest.fn(async () => ({})) },
      attachment: { updateMany: jest.fn(async () => ({ count: 0 })) },
    };
    const prismaMock = {
      category: {
        findFirst: jest.fn(async () => ({
          id: 'cat1',
          defaultSlaHours: 24,
          defaultDepartmentId: null,
        })),
      },
      department: { findFirst: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(txMock),
      ),
    };
    return { prismaMock, txMock, created };
  }

  it('uses the incremented ticketSeq, zero-padded, with the current year', async () => {
    const { prismaMock, txMock, created } = buildService(42);
    const moduleRef = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    const service = moduleRef.get(TicketsService);

    const ticket = (await service.create(student, {
      title: 'Broken projector in LH4',
      description: 'The projector flickers during lectures.',
      categoryId: 'cat1',
    })) as Record<string, unknown>;

    const year = new Date().getFullYear();
    expect(ticket.ref).toBe(`CD-${year}-00042`);
    expect(txMock.institution.update).toHaveBeenCalledWith({
      where: { id: 'inst1' },
      data: { ticketSeq: { increment: 1 } },
    });

    // dueAt = createdAt + category.defaultSlaHours (24h)
    const createdAt = created[0].createdAt as Date;
    const dueAt = created[0].dueAt as Date;
    expect(dueAt.getTime() - createdAt.getTime()).toBe(24 * 3_600_000);
    expect(created[0].institutionId).toBe('inst1');
    expect(created[0].createdById).toBe('student1');

    // a CREATED event was written in the same transaction
    expect(txMock.ticketEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'CREATED', ticketId: 'ticket1' }),
      }),
    );
  });

  it('pads small sequences to five digits', async () => {
    const { prismaMock } = buildService(7);
    const moduleRef = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    const ticket = (await moduleRef.get(TicketsService).create(student, {
      title: 'Another ticket',
      description: 'Something needs fixing on campus.',
      categoryId: 'cat1',
    })) as Record<string, unknown>;
    expect(ticket.ref).toBe(`CD-${new Date().getFullYear()}-00007`);
  });
});
