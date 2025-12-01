// Copyright (C) 2021 - present Juergen Zimmermann, Hochschule Karlsruhe
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

// eslint-disable-next-line max-classes-per-file

import { UseFilters, UseGuards, UseInterceptors } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { IsInt, IsNumberString, Min } from 'class-validator';
import { AuthGuard, Roles } from 'nest-keycloak-connect';
import { getLogger } from '../../logger/logger.js';
import { ResponseTimeInterceptor } from '../../logger/response-time.js';
import {
    PlatformAccountDTO,
    PlatformAccountDtoOhneRef,
} from '../controller/plattformAccount-dto.js';
import {
    PlatformAccountCreate,
    PlatformAccountUpdate,
    PlatformAccountWriteService,
} from '../service/plattformAccount-write-service.js';
import { HttpExceptionFilter } from './http-exception-filter.js';
import { type IdInput } from './query.js';

// Authentifizierung und Autorisierung durch
//  GraphQL Shield
//      https://www.graphql-shield.com
//      https://github.com/maticzav/graphql-shield
//      https://github.com/nestjs/graphql/issues/92
//      https://github.com/maticzav/graphql-shield/issues/213
//  GraphQL AuthZ
//      https://github.com/AstrumU/graphql-authz
//      https://www.the-guild.dev/blog/graphql-authz

export type CreatePayload = {
    readonly id: number;
};

export type UpdatePayload = {
    readonly version: number;
};

export type DeletePayload = {
    readonly success: boolean;
};

export class PlatformAccountUpdateDTO extends PlatformAccountDtoOhneRef {
    @IsNumberString()
    readonly id!: string;

    @IsInt()
    @Min(0)
    readonly version!: number;
}

@Resolver('PlatformAccount')
// alternativ: globale Aktivierung der Guards https://docs.nestjs.com/security/authorization#basic-rbac-implementation
@UseGuards(AuthGuard)
@UseFilters(HttpExceptionFilter)
@UseInterceptors(ResponseTimeInterceptor)
export class PlatformAccountMutationResolver {
    readonly #service: PlatformAccountWriteService;

    readonly #logger = getLogger(PlatformAccountMutationResolver.name);

    constructor(service: PlatformAccountWriteService) {
        this.#service = service;
    }

    @Mutation('createPlatformAccount')
    @Roles('admin', 'user')
    async create(@Args('input') accountDTO: PlatformAccountDTO) {
        this.#logger.debug('createPlatformAccount: accountDTO=%o', accountDTO);

        const account = this.#dtoToCreate(accountDTO);
        const id = await this.#service.create(account);
        this.#logger.debug('createPlatformAccount: id=%d', id);
        const payload: CreatePayload = { id };
        return payload;
    }

    @Mutation('updatePlatformAccount')
    @Roles('admin', 'user')
    async update(@Args('input') accountDTO: PlatformAccountUpdateDTO) {
        this.#logger.debug('updatePlatformAccount: accountDTO=%o', accountDTO);

        const account = this.#dtoToUpdate(accountDTO);
        const versionStr = `"${accountDTO.version.toString()}"`;

        const versionResult = await this.#service.update({
            id: Number.parseInt(accountDTO.id, 10),
            account,
            version: versionStr,
        });
        this.#logger.debug(
            'updatePlatformAccount: versionResult=%d',
            versionResult,
        );
        const payload: UpdatePayload = { version: versionResult };
        return payload;
    }

    @Mutation('deletePlatformAccount')
    @Roles('admin')
    async delete(@Args() id: IdInput) {
        const idValue = id.id;
        this.#logger.debug('deletePlatformAccount: idValue=%s', idValue);
        await this.#service.delete(Number(idValue));
        const payload: DeletePayload = { success: true };
        return payload;
    }

    #dtoToCreate(dto: PlatformAccountDTO): PlatformAccountCreate {
        const now = new Date();
        const account: PlatformAccountCreate = {
            displayName: dto.displayName,
            ownerEmail: dto.ownerEmail,
            createdAt: now,
            updatedAt: now,
        };
        return account;
    }

    #dtoToUpdate(dto: PlatformAccountUpdateDTO): PlatformAccountUpdate {
        const account: PlatformAccountUpdate = {
            displayName: dto.displayName,
            ownerEmail: dto.ownerEmail,
        };
        return account;
    }

    // hier könnten ggf. noch spezifische Fehlertexte für Create/Update
    // gemappt werden, analog zum Buch-Beispiel
}
