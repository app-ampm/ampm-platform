/** A bundled picture: Metro replaces the import with the number of its asset. */
declare module "*.svg" {
  const asset: number;
  // Metro and the browser hand a bundled file over as the default export.
  // eslint-disable-next-line import-x/no-default-export
  export default asset;
}
