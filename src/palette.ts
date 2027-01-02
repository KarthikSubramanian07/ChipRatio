export interface Paint {
  name: string;
  /** The clay, its shaded side, and the spots around the edge. */
  base: string;
  shade: string;
  spot: string;
}

export const PAINTS: Record<string, Paint> = {
  white: { name: 'White', base: '#f6f3ea', shade: '#cfcabb', spot: '#8fa3b5' },
  red: { name: 'Red', base: '#e0453a', shade: '#a82b24', spot: '#fbeee2' },
  blue: { name: 'Blue', base: '#3d7be0', shade: '#2454a8', spot: '#f3f1e6' },
  green: { name: 'Green', base: '#58b46c', shade: '#348049', spot: '#f8f3d8' },
  black: { name: 'Black', base: '#3a3a3d', shade: '#1b1b1e', spot: '#e9dfc4' },
  purple: { name: 'Purple', base: '#8d62d9', shade: '#6140a3', spot: '#f5e9fb' },
  orange: { name: 'Orange', base: '#f08a3c', shade: '#b95f1e', spot: '#fff2dc' },
  pink: { name: 'Pink', base: '#f191b5', shade: '#c4638a', spot: '#fff4f8' },
  yellow: { name: 'Yellow', base: '#f2c744', shade: '#bd9420', spot: '#5b4a1a' },
  gray: { name: 'Gray', base: '#9a9c9e', shade: '#6d7073', spot: '#f1f1ee' },
};
