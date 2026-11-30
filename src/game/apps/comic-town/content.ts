export const palette = {
  ink: 0x283137, paper: 0xfff0cb, sand: 0xf5c980, rim: 0xb97151, shadow: 0xc38662,
  road: 0x485967, curb: 0xed9f64, red: 0xdd513c, orange: 0xee864f, yellow: 0xffca57,
  jade: 0x5ac2ac, teal: 0x287f81, green: 0x709c65, glass: 0xaadbd0, blue: 0x76a7c3,
  brick: 0xc67456, white: 0xfff3dc, sky: 0x8ac9c4
} as const;

export const stages = [
  { id: 'corner', label: 'Corner', bounds: [-7.6, 7.2, -6.1, 6.3], highest: 5.0 },
  { id: 'block', label: 'Block', bounds: [-11.4, 12.8, -10.2, 9.6], highest: 6.5 },
  { id: 'town', label: 'Town', bounds: [-17.0, 18.0, -14.0, 13.2], highest: 8.1 },
  { id: 'district', label: 'District', bounds: [-21.0, 25.6, -16.1, 21.0], highest: 8.1 }
] as const;
