import { beforeEach, describe, expect, test, vi } from 'vitest';
import { type Pageable } from '../../src/plattformAccount/service/pageable.js';
import { PlatformAccountService } from '../../src/plattformAccount/service/plattformAccount-service.js';
import { PrismaService } from '../../src/plattformAccount/service/prisma-service.js';
import { type Suchparameter } from '../../src/plattformAccount/service/suchparameter.js';

// Wir bauen einen Prisma-Mock mit exakt der Signatur, die Prisma nutzt:
const createPrismaMock = () => ({
    platformAccount: {
        // findMany(args) → genau 1 Param
        findMany: vi.fn<(args: any) => Promise<any[]>>(),
        count: vi.fn<() => Promise<number>>(),
        findUnique: vi.fn<(args: any) => Promise<any>>(),
    },
});

describe('PlatformAccountService.find', () => {
    let service: PlatformAccountService;
    let prismaMock: ReturnType<typeof createPrismaMock>;

    beforeEach(() => {
        prismaMock = createPrismaMock();

        const prismaService = {
            client: prismaMock,
        } as unknown as PrismaService;

        service = new PlatformAccountService(prismaService);
    });

    test('displayName vorhanden', async () => {
        const suchparameter: Suchparameter = { displayName: 'Acme' };
        const pageable: Pageable = { number: 1, size: 5 };

        const mockAccount = {
            id: 1,
            displayName: 'Acme GmbH',
            ownerEmail: 'info@acme.com',
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        prismaMock.platformAccount.findMany.mockResolvedValueOnce([
            mockAccount,
        ]);

        prismaMock.platformAccount.count.mockResolvedValueOnce(1);

        const result = await service.find(suchparameter, pageable);

        expect(result.content).toHaveLength(1);
        expect(result.content[0]).toStrictEqual(mockAccount);
    });

    test('kein Resultat', async () => {
        const suchparameter: Suchparameter = { displayName: 'XYZ' };
        const pageable: Pageable = { number: 1, size: 5 };

        prismaMock.platformAccount.findMany.mockResolvedValueOnce([]);

        await expect(service.find(suchparameter, pageable)).rejects.toThrow(
            /Keine PlatformAccounts gefunden/,
        );
    });
});
