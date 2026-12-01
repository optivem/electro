export type Group = 'field' | 'office' | 'planning';

export interface AppRoute {
  path: string;
  key: string;
  group?: Group;
}

export const routes: AppRoute[] = [
  { path: '/', key: 'home' },
  { path: '/report', key: 'report', group: 'field' },
  { path: '/tests', key: 'tests', group: 'field' },
  { path: '/defects', key: 'defects', group: 'field' },
  { path: '/hours', key: 'hours', group: 'office' },
  { path: '/papers', key: 'papers', group: 'office' },
  { path: '/map', key: 'map', group: 'planning' },
  { path: '/roles', key: 'roles', group: 'planning' },
];

export const groups: Group[] = ['field', 'office', 'planning'];
