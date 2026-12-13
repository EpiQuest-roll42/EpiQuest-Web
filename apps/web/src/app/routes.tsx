import { Navigate, type RouteObject } from 'react-router';
import { JoinCampaignRoute } from './JoinCampaignRoute';
import { RequireAuthentication } from './RequireAuthentication';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import { AppLayout } from './layout/AppLayout';
import { AuthLayout } from './layout/AuthLayout';
import { PlayerDisplayLayout } from './layout/PlayerDisplayLayout';
import { RouteHydrateFallback } from './layout/RouteHydrateFallback';
import { RouteTitleLayout } from './layout/RouteTitleLayout';
import type { RouteHandle } from './RouteHandle';
import { CampaignListView } from '../views/CampaignListView';
import { LoginView } from '../views/LoginView';
import { NotFoundView } from '../views/NotFoundView';
import { ProfileView } from '../views/ProfileView';
import { RegisterView } from '../views/RegisterView';
import { SettingsView } from '../views/SettingsView';

export const appRoutes: RouteObject[] = [
  {
    element: <RouteTitleLayout />,
    HydrateFallback: RouteHydrateFallback,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          {
            path: 'connexion',
            element: <LoginView />,
            handle: { title: 'Connexion' } satisfies RouteHandle,
          },
          {
            path: 'inscription',
            element: <RegisterView />,
            handle: { title: 'Créer un compte' } satisfies RouteHandle,
          },
        ],
      },
      {
        path: '/',
        element: <AppLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/campagnes" replace />,
          },
          {
            path: 'campagnes',
            element: <RequireAuthentication />,
            children: [
              {
                index: true,
                element: <CampaignListView />,
                handle: { title: 'Mes campagnes' } satisfies RouteHandle,
              },
              {
                path: 'nouvelle',
                lazy: async () => {
                  const { CreateCampaignView } = await import('../views/CreateCampaignView');
                  return { Component: CreateCampaignView };
                },
                handle: { title: 'Créer une campagne' } satisfies RouteHandle,
              },
              {
                path: ':campaignId/quitter',
                lazy: async () => {
                  const { LeaveCampaignView } = await import('../views/LeaveCampaignView');
                  return { Component: LeaveCampaignView };
                },
                handle: { title: 'Quitter une campagne' } satisfies RouteHandle,
              },
              {
                path: ':campaignId/personnage',
                lazy: async () => {
                  const { ChooseCharacterView } = await import('../views/ChooseCharacterView');
                  return { Component: ChooseCharacterView };
                },
                handle: { title: 'Choisir mon personnage' } satisfies RouteHandle,
              },
              {
                path: ':campaignId',
                lazy: async () => {
                  const { GameMasterView } = await import('../views/GameMasterView');
                  return { Component: GameMasterView };
                },
                handle: { title: 'Campagne' } satisfies RouteHandle,
              },
              {
                path: ':campaignId/preparation/rencontres/:encounterId',
                lazy: async () => {
                  const { EncounterBuilderView } = await import('../views/EncounterBuilderView');
                  return { Component: EncounterBuilderView };
                },
                handle: { title: 'Constructeur de rencontres' } satisfies RouteHandle,
              },
              {
                path: ':campaignId/preparation/cartes/:mapId',
                lazy: async () => {
                  const { MapEditorView } = await import('../views/MapEditorView');
                  return { Component: MapEditorView };
                },
                handle: { title: 'Éditeur de carte' } satisfies RouteHandle,
              },
              {
                path: ':campaignId/preparation/:section?',
                lazy: async () => {
                  const { CampaignPreparationView } =
                    await import('../views/CampaignPreparationView');
                  return { Component: CampaignPreparationView };
                },
                handle: { title: 'Préparation' } satisfies RouteHandle,
              },
              {
                path: ':campaignId/partie',
                lazy: async () => {
                  const { PlayerGameView } = await import('../views/PlayerGameView');
                  return { Component: PlayerGameView };
                },
                handle: { title: 'Partie' } satisfies RouteHandle,
              },
            ],
          },
          {
            path: 'rejoindre',
            element: (
              <RequireAuthentication>
                <JoinCampaignRoute />
              </RequireAuthentication>
            ),
            handle: { title: 'Rejoindre une campagne' } satisfies RouteHandle,
          },
          {
            path: 'bestiaire',
            element: <RequireAuthentication />,
            children: [
              {
                index: true,
                lazy: async () => {
                  const { BestiaryView } = await import('../views/BestiaryView');
                  return { Component: BestiaryView };
                },
                handle: { title: 'Bestiaire' } satisfies RouteHandle,
              },
            ],
          },
          {
            path: 'personnages',
            element: <RequireAuthentication />,
            children: [
              {
                path: 'nouveau',
                lazy: async () => {
                  const { NewCharacterView } = await import('../views/NewCharacterView');
                  return { Component: NewCharacterView };
                },
                handle: { title: 'Nouveau personnage' } satisfies RouteHandle,
              },
              {
                path: ':characterId',
                lazy: async () => {
                  const { CharacterSheetView } = await import('../views/CharacterSheetView');
                  return { Component: CharacterSheetView };
                },
                handle: { title: 'Fiche de personnage' } satisfies RouteHandle,
              },
              {
                path: ':characterId/niveau-superieur',
                lazy: async () => {
                  const { LevelUpView } = await import('../views/LevelUpView');
                  return { Component: LevelUpView };
                },
                handle: { title: 'Montée de niveau' } satisfies RouteHandle,
              },
              {
                path: ':characterId/creation/:step?',
                lazy: async () => {
                  const { CharacterCreationView } = await import('../views/CharacterCreationView');
                  return { Component: CharacterCreationView };
                },
                handle: { title: 'Création de personnage' } satisfies RouteHandle,
              },
            ],
          },
          {
            path: 'a-propos',
            lazy: async () => {
              const { AboutView } = await import('../views/AboutView');
              return { Component: AboutView };
            },
            handle: { title: 'À propos' } satisfies RouteHandle,
          },
          {
            path: 'profil',
            element: (
              <RequireAuthentication>
                <ProfileView />
              </RequireAuthentication>
            ),
            handle: { title: 'Profil' } satisfies RouteHandle,
          },
          {
            path: 'parametres',
            element: (
              <RequireAuthentication>
                <SettingsView />
              </RequireAuthentication>
            ),
            handle: { title: 'Paramètres' } satisfies RouteHandle,
          },
          {
            path: '*',
            element: <NotFoundView />,
            handle: { title: 'Page introuvable' } satisfies RouteHandle,
          },
        ],
      },

      {
        path: '/vue-joueurs',
        element: <PlayerDisplayLayout />,
        children: [
          {
            index: true,
            lazy: async () => {
              const { PlayerDisplayView } = await import('../views/PlayerDisplayView');
              return { Component: PlayerDisplayView };
            },
            handle: { title: 'Écran de table' } satisfies RouteHandle,
          },
          {
            path: ':campaignId',
            lazy: async () => {
              const { PlayerDisplayView } = await import('../views/PlayerDisplayView');
              return { Component: PlayerDisplayView };
            },
            handle: { title: 'Écran de table' } satisfies RouteHandle,
          },
        ],
      },
    ],
  },
];
