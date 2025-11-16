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

import { UseFilters, UseInterceptors } from '@nestjs/common';
import { Args, Query, Resolver } from '@nestjs/graphql';
import { Public } from 'nest-keycloak-connect';
import { type PlatformAccountModel } from '../../generated/prisma/models/PlatformAccount.js';
import { getLogger } from '../../logger/logger.js';
import { ResponseTimeInterceptor } from '../../logger/response-time.js';
import { createPageable } from '../service/pageable.js';
import { PlatformAccountService } from '../service/plattformAccount-service.js';
import { Slice } from '../service/slice.js';
import { Suchparameter } from '../service/suchparameter.js';
import { HttpExceptionFilter } from './http-exception-filter.js';

export type IdInput = {
    readonly id: string;
};

export type SuchparameterInput = {
    readonly suchparameter: Suchparameter;
};

@Resolver('PlatformAccount')
@UseFilters(HttpExceptionFilter)
@UseInterceptors(ResponseTimeInterceptor)
export class PlatformAccountQueryResolver {
    readonly #service: PlatformAccountService;

    readonly #logger = getLogger(PlatformAccountQueryResolver.name);

    constructor(service: PlatformAccountService) {
        this.#service = service;
    }

    @Query('platformAccount')
    @Public()
    async findById(
        @Args() { id }: IdInput,
    ): Promise<Readonly<PlatformAccountModel>> {
        this.#logger.debug('findById: id=%s', id);

        const account: Readonly<PlatformAccountModel> =
            await this.#service.findById({ id: Number(id) });

        this.#logger.debug('findById: account=%o', account);
        return account;
    }

    @Query('platformAccounts')
    @Public()
    async find(
        @Args() input: SuchparameterInput | undefined,
    ): Promise<PlatformAccountModel[]> {
        this.#logger.debug('find: input=%s', JSON.stringify(input));

        const pageable = createPageable({});
        const suchparameter = input?.suchparameter;

        const accountsSlice: Readonly<Slice<Readonly<PlatformAccountModel>>> =
            await this.#service.find(suchparameter, pageable); // NOSONAR

        this.#logger.debug('find: accountsSlice=%o', accountsSlice);
        return accountsSlice.content;
    }
}
