export interface Item {
  id: number;
  name: string;
  value: number;
  active: boolean;
  date: string;
  tags: string[];
  image?: string;
  issued?: number;
}
export interface Resource {
  path: string;
  title: string;
  metric: string;
}

export interface Section {
  title: string;
  resources: Resource[];
}

export interface ListPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
