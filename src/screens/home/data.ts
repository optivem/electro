// Reference data of the home screen, served by the mock API as GET /api/home. Invented.

export interface HomeData {
  /** Today at a glance: sites in work, crews on site, workers in Germany. */
  today: { sites: number; crews: number; workers: number };
}

export const DATA: HomeData = {
  today: { sites: 3, crews: 4, workers: 17 },
};
