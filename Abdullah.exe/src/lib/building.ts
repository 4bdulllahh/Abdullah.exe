import type { Kind, Project } from '../data/projects';

/** The kind that decides the shape of a building: the most special one wins over "web". */
const ORDER: Kind[] = ['games', 'hardware', 'mobile', 'ai', 'web'];
export const shapeOf = ({ kinds }: Pick<Project, 'kinds'>): Kind =>
  ORDER.find((kind) => kinds.includes(kind)) ?? 'web';

/** From 2 to 7. A project built with more parts gets more floors, and the main six one extra. */
export const floorsOf = ({ stack, featured }: Pick<Project, 'stack' | 'featured'>) =>
  Math.max(2, Math.min(7, Math.round(stack.length / 2) + (featured ? 1 : 0)));
