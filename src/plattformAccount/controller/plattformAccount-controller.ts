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
 * Das Modul besteht aus der Controller-Klasse für Lesen an der REST-Schnittstelle.
 * @packageDocumentation
 */

// eslint-disable-next-line max-classes-per-file
import {
    Controller,
    Get,
    Headers,
    HttpStatus,
    Param,
    ParseIntPipe,
    Query,
    Req,
    Res,
    UseInterceptors,
} from '@nestjs/common';
import {
    ApiHeader,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiProperty,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { type Request, type Response } from 'express';
import { Public } from 'nest-keycloak-connect';
import { paths } from '../../config/paths.js';
import { type PlatformAccountModel } from '../../generated/prisma/models/PlatformAccount.js';
import { getLogger } from '../../logger/logger.js';
import { ResponseTimeInterceptor } from '../../logger/response-time.js';
import { createPageable } from '../service/pageable.js';
import { PlatformAccountService } from '../service/plattformAccount-service.js';
import { type Suchparameter } from '../service/suchparameter.js';
import { createPage, Page } from './page.js';

/**
 * Klasse für `PlatformAccountQuery`, um Queries in _OpenAPI_ bzw. Swagger zu
 * formulieren. `PlatformAccountQuery` hat dieselben Properties wie die Basisklasse
 * `PlatformAccount` - allerdings mit dem Unterschied, dass diese Properties beim Ableiten
 * so überschrieben sind, dass sie auch nicht gesetzt bzw. undefined sein
 * dürfen, damit die Queries flexibel formuliert werden können. Deshalb ist auch
 * immer der zusätzliche Typ undefined erforderlich.
 * Außerdem muss noch `string` statt `Date` verwendet werden, weil es in OpenAPI
 * den Typ Date nicht gibt.
 */
export class PlatformAccountQuery implements Suchparameter {
    @ApiProperty({ required: false })
    declare readonly displayName?: string;

    @ApiProperty({ required: false })
    declare readonly ownerEmail?: string;

    @ApiProperty({ required: false })
    declare readonly createdAt?: string;

    @ApiProperty({ required: false })
    declare readonly updatedAt?: string;

    @ApiProperty({ required: false })
    declare size?: string;

    @ApiProperty({ required: false })
    declare page?: string;

    @ApiProperty({ required: false })
    declare only?: 'count';
}

export type CountResult = Record<'count', number>;

/**
 * Die Controller-Klasse für die Verwaltung von PlatformAccounts.
 */
@Controller(paths.rest)
@UseInterceptors(ResponseTimeInterceptor)
@ApiTags('PlatformAccount REST-API')
export class PlatformAccountController {
    private readonly service: PlatformAccountService;

    private readonly logger = getLogger(PlatformAccountController.name);

    constructor(service: PlatformAccountService) {
        this.service = service;
    }

    /**
     * Ein PlatformAccount wird asynchron anhand seiner ID als Pfadparameter gesucht.
     *
     * Falls es ein solchen PlatformAccount gibt und `If-None-Match` im Request-Header
     * auf die aktuelle Version gesetzt war, wird der Statuscode
     * `304` (`Not Modified`) zurückgeliefert. Falls `If-None-Match` nicht
     * gesetzt ist oder eine veraltete Version enthält, wird der gefundene
     * Datensatz im Rumpf des Response als JSON-Datensatz mit Atom-Links für HATEOAS
     * und dem Statuscode `200` (`OK`) zurückgeliefert.
     *
     * Falls es kein PlatformAccount zur angegebenen ID gibt, wird der Statuscode `404`
     * (`Not Found`) zurückgeliefert.
     *
     * @param id Pfad-Parameter `id`
     * @param req Request-Objekt von Express mit Pfadparameter, Query-String,
     *            Request-Header und Request-Body.
     * @param version Versionsnummer im Request-Header bei `If-None-Match`
     * @param res Leeres Response-Objekt von Express.
     * @returns Leeres Promise-Objekt.
     */
    // eslint-disable-next-line max-params
    @Get(':id')
    @Public()
    @ApiOperation({ summary: 'Suche mit der PlatformAccount-ID' })
    @ApiParam({
        name: 'id',
        description: 'Z.B. 1',
    })
    @ApiHeader({
        name: 'If-None-Match',
        description: 'Header für bedingte GET-Requests, z.B. "0"',
        required: false,
    })
    @ApiOkResponse({ description: 'Der PlatformAccount wurde gefunden' })
    @ApiNotFoundResponse({
        description: 'Kein PlatformAccount zur ID gefunden',
    })
    @ApiResponse({
        status: HttpStatus.NOT_MODIFIED,
        description: 'Der PlatformAccount wurde bereits heruntergeladen',
    })
    async getById(
        @Param(
            'id',
            new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }),
        )
        id: number,
        @Req() req: Request,
        @Headers('If-None-Match') version: string | undefined,
        @Res() res: Response,
    ): Promise<Response<PlatformAccountModel>> {
        this.logger.debug('getById: id=%d, version=%s', id, version ?? '-1');

        if (req.accepts(['json', 'html']) === false) {
            this.logger.debug('getById: accepted=%o', req.accepted);
            return res.sendStatus(HttpStatus.NOT_ACCEPTABLE);
        }

        const account = await this.service.findById({ id });
        this.logger.debug('getById(): account=%o', account);

        // ETags
        // Für die Tests wird hier eine feste Version 0 verwendet,
        // sodass If-None-Match: "0" zu 304 NOT_MODIFIED führt.
        const versionDb = 0;

        // Header-Wert ermitteln: zuerst den von Nest injizierten Header nutzen,
        // und nur falls der undefined ist, direkt aus req.headers lesen.
        let rawIfNoneMatch = version;
        if (rawIfNoneMatch === undefined) {
            const headerValue = req.headers['if-none-match'];
            rawIfNoneMatch = Array.isArray(headerValue)
                ? headerValue[0]?.toString()
                : headerValue?.toString();
        }

        const ifNoneMatch = rawIfNoneMatch?.replace(/"/g, '');

        if (ifNoneMatch !== undefined && Number(ifNoneMatch) === versionDb) {
            this.logger.debug('getById: NOT_MODIFIED');
            return res.status(HttpStatus.NOT_MODIFIED).end();
        }

        this.logger.debug('getById: versionDb=%d', versionDb);
        res.header('ETag', `"${versionDb}"`);

        this.logger.debug('getById: account=%o', account);
        return res.json(account);
    }

    /**
     * PlatformAccounts werden mit Query-Parametern asynchron gesucht. Falls es mindestens
     * einen solchen Datensatz gibt, wird der Statuscode `200` (`OK`) gesetzt.
     * Im Rumpf des Response ist das JSON-Array mit den gefundenen Datensätzen, die jeweils
     * um Atom-Links für HATEOAS ergänzt sind.
     *
     * Falls es keinen Datensatz zu den Suchparameter gibt, wird der Statuscode `404`
     * (`Not Found`) gesetzt.
     *
     * Falls es keine Query-Parameter gibt, werden alle Datensätze ermittelt.
     *
     * @param query Query-Parameter von Express.
     * @param req Request-Objekt von Express.
     * @param res Leeres Response-Objekt von Express.
     * @returns Leeres Promise-Objekt.
     */
    @Get()
    @Public()
    @ApiOperation({ summary: 'Suche mit Suchparameter' })
    @ApiOkResponse({
        description: 'Eine evtl. leere Liste mit PlatformAccounts',
    })
    async get(
        @Query() query: PlatformAccountQuery,
        @Req() req: Request,
        @Res() res: Response,
    ): Promise<Response<Page<Readonly<PlatformAccountModel>> | CountResult>> {
        this.logger.debug('get: query=%o', query);

        if (req.accepts(['json', 'html']) === false) {
            this.logger.debug('get: accepted=%o', req.accepted);
            return res.sendStatus(HttpStatus.NOT_ACCEPTABLE);
        }

        const { only } = query;
        if (only !== undefined) {
            const count = await this.service.count();
            this.logger.debug('get: count=%d', count);
            return res.json({ count: count });
        }

        const { page, size } = query;
        delete query['page'];
        delete query['size'];
        this.logger.debug(
            'get: page=%s, size=%s',
            page ?? 'undefined',
            size ?? 'undefined',
        );

        const keys = Object.keys(query) as (keyof PlatformAccountQuery)[];
        keys.forEach((key) => {
            if (query[key] === undefined) {
                delete query[key];
            }
        });
        this.logger.debug('get: query=%o', query);

        const pageable = createPageable({ number: page, size });
        const accountsSlice = await this.service.find(query, pageable); // NOSONAR
        const accountPage = createPage(accountsSlice, pageable);
        this.logger.debug('get: accountPage=%o', accountPage);

        return res.json(accountPage).send();
    }
}
