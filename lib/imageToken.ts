/** File name of a product's JPEG at /api/meta/catalog/image/, made from its id. Works in the browser too. */
export const imageToken = (id: string) => `p_${btoa(id).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.jpg`;
