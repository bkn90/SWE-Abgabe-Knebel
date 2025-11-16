/* eslint-disable max-lines */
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

/**
 * Das Modul besteht aus der Controller-Klasse für Schreiben an der REST-Schnittstelle.
 * @packageDocumentation
 */

import {
    Body,
    Controller,
    Delete,
    Headers,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Put,
    Req,
    Res,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiHeader,
    ApiNoContentResponse,
    ApiOperation,
    ApiParam,
    ApiPreconditionFailedResponse,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { type Request, type Response } from 'express';
import { AuthGuard, Roles } from 'nest-keycloak-connect';
import { paths } from '../../config/paths.js';
import { getLogger } from '../../logger/logger.js';
import { ResponseTimeInterceptor } from '../../logger/response-time.js';
import {
    PlatformAccountCreate,
    PlatformAccountUpdate,
    PlatformAccountWriteService,
} from '../service/plattformAccount-write-service.js';
import { createBaseUri } from './create-base-uri.js';
import {
    PlatformAccountDTO,
    PlatformAccountDtoOhneRef,
} from './plattformAccount-dto.js';

const MSG_FORBIDDEN = 'Kein Token mit ausreichender Berechtigung vorhanden';

/**
 * Die Controller-Klasse für die Verwaltung von PlatformAccounts.
 */
@Controller(paths.rest)
@UseGuards(AuthGuard)
@UseInterceptors(ResponseTimeInterceptor)
@ApiTags('PlatformAccount REST-API')
@ApiBearerAuth()
export class PlatformAccountWriteController {
    readonly #service: PlatformAccountWriteService;

    readonly #logger = getLogger(PlatformAccountWriteController.name);

    constructor(service: PlatformAccountWriteService) {
        this.#service = service;
    }

    /**
     * Ein neuer PlatformAccount wird asynchron angelegt. Der neu anzulegende Account
     * ist als JSON-Datensatz im Request-Objekt enthalten. Wenn es keine
     * Verletzungen von Constraints gibt, wird der Statuscode `201` (`Created`)
     * gesetzt und im Response-Header wird `Location` auf die URI so gesetzt,
     * dass damit der neu angelegte PlatformAccount abgerufen werden kann.
     *
     * Falls Constraints verletzt sind, wird der Statuscode `400` (`Bad Request`)
     * gesetzt.
     */
    @Post()
    @Roles('admin', 'user')
    @ApiOperation({ summary: 'Einen neuen PlatformAccount anlegen' })
    @ApiCreatedResponse({ description: 'Erfolgreich neu angelegt' })
    @ApiBadRequestResponse({ description: 'Fehlerhafte PlatformAccount-Daten' })
    @ApiForbiddenResponse({ description: MSG_FORBIDDEN })
    async post(
        @Body() dto: PlatformAccountDTO,
        @Req() req: Request,
        @Res() res: Response,
    ): Promise<Response> {
        this.#logger.debug('post: dto=%o', dto);

        const account = this.#dtoToCreateInput(dto);
        const id = await this.#service.create(account);

        const location = `${createBaseUri(req)}/${id}`;
        this.#logger.debug('post: location=%s', location);
        return res.location(location).send();
    }

    /**
     * Ein vorhandener PlatformAccount wird asynchron aktualisiert.
     */
    // eslint-disable-next-line max-params
    @Put(':id')
    @Roles('admin', 'user')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({
        summary: 'Einen vorhandenen PlatformAccount aktualisieren',
    })
    @ApiParam({
        name: 'id',
        description: 'Z.B. 1',
    })
    @ApiHeader({
        name: 'If-Match',
        description: 'Header für optimistische Synchronisation',
        required: false,
    })
    @ApiNoContentResponse({ description: 'Erfolgreich aktualisiert' })
    @ApiBadRequestResponse({ description: 'Fehlerhafte PlatformAccount-Daten' })
    @ApiPreconditionFailedResponse({
        description: 'Falsche Version im Header \"If-Match\"',
    })
    @ApiResponse({
        status: HttpStatus.PRECONDITION_REQUIRED,
        description: 'Header \"If-Match\" fehlt',
    })
    @ApiForbiddenResponse({ description: MSG_FORBIDDEN })
    async put(
        @Body() dto: PlatformAccountDtoOhneRef,
        @Param(
            'id',
            new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }),
        )
        id: number,
        @Headers('If-Match') version: string | undefined,
        @Res() res: Response,
    ): Promise<Response> {
        this.#logger.debug(
            'put: id=%d, dto=%o, version=%s',
            id,
            dto,
            version ?? 'undefined',
        );

        if (version === undefined) {
            const msg = 'Header \"If-Match\" fehlt';
            this.#logger.debug('put: msg=%s', msg);
            return res
                .status(HttpStatus.PRECONDITION_REQUIRED)
                .set('Content-Type', 'application/json')
                .send(msg);
        }

        const account = this.#dtoToUpdateInput(dto);
        const neueVersion = await this.#service.update({
            id,
            account,
            version,
        });
        this.#logger.debug('put: version=%d', neueVersion);
        return res.header('ETag', `"${neueVersion}"`).send();
    }

    /**
     * Ein PlatformAccount wird anhand seiner ID gelöscht.
     */
    @Delete(':id')
    @Roles('admin')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'PlatformAccount mit der ID löschen' })
    @ApiNoContentResponse({
        description:
            'Der PlatformAccount wurde gelöscht oder war nicht vorhanden',
    })
    @ApiForbiddenResponse({ description: MSG_FORBIDDEN })
    async delete(@Param('id') id: number) {
        this.#logger.debug('delete: id=%d', id);
        await this.#service.delete(id);
    }

    #dtoToCreateInput(dto: PlatformAccountDTO): PlatformAccountCreate {
        const now = new Date();
        const input: PlatformAccountCreate = {
            displayName: dto.displayName,
            ownerEmail: dto.ownerEmail,
            createdAt: now,
            updatedAt: now,
        };
        return input;
    }

    #dtoToUpdateInput(dto: PlatformAccountDtoOhneRef): PlatformAccountUpdate {
        const input: PlatformAccountUpdate = {
            displayName: dto.displayName,
            ownerEmail: dto.ownerEmail,
            // updatedAt wird im WriteService über Prisma gesetzt bzw. ausgewertet
        };
        return input;
    }
}
/* eslint-enable max-lines */
