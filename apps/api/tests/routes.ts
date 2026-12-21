import { type INestApplication, RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { API_PREFIX } from '../src/app.setup.js';
import { IS_PUBLIC } from '../src/auth/public.decorator.js';
import type { CampaignRole } from '../src/campaigns/campaign-role.js';
import { CAMPAIGN_ACCESS } from '../src/permissions/campaign-access.js';

export interface RouteInfo {
  readonly method: string;
  readonly path: string;
  readonly isPublic: boolean;
  readonly campaignRoles: readonly CampaignRole[] | undefined;
  readonly fixture: boolean;
}

const UNPREFIXED_CONTROLLERS = ['health'];

function segments(path: unknown): string[] {
  const value = Array.isArray(path) ? path[0] : path;
  return typeof value === 'string' ? value.split('/').filter((part) => part !== '') : [];
}

export function listRoutes(app: INestApplication, fixtures: readonly Type[] = []): RouteInfo[] {
  const discovery = app.get(DiscoveryService);
  const reflector = app.get(Reflector);
  const scanner = new MetadataScanner();
  const routes: RouteInfo[] = [];

  for (const wrapper of discovery.getControllers()) {
    const controller = wrapper.metatype as Type | null;
    const prototype = controller?.prototype as Record<string, unknown> | undefined;
    if (controller === null || controller === undefined || prototype === undefined) {
      continue;
    }
    const controllerPath = segments(Reflect.getMetadata(PATH_METADATA, controller));
    const prefix = UNPREFIXED_CONTROLLERS.includes(controllerPath.join('/'))
      ? []
      : segments(API_PREFIX);

    for (const name of scanner.getAllMethodNames(prototype)) {
      const handler = prototype[name];
      if (typeof handler !== 'function') {
        continue;
      }
      const handlerPath: unknown = Reflect.getMetadata(PATH_METADATA, handler);
      if (handlerPath === undefined) {
        continue;
      }
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod;
      const targets = [handler, controller];
      routes.push({
        method: RequestMethod[method],
        path: `/${[...prefix, ...controllerPath, ...segments(handlerPath)].join('/')}`,
        isPublic: reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets) === true,
        campaignRoles: reflector.getAllAndOverride<readonly CampaignRole[] | undefined>(
          CAMPAIGN_ACCESS,
          targets,
        ),
        fixture: fixtures.includes(controller),
      });
    }
  }
  return routes.sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`));
}

export function fillPath(path: string, campaignId: string): string {
  return path.replace(/:campaignId\b/g, campaignId).replace(/:\w+/g, crypto.randomUUID());
}

export function routeName(route: RouteInfo): string {
  return `${route.method} ${route.path}`;
}
