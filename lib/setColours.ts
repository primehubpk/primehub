/**
 * Kangan sets whose one photo shows the same set in several colours: the customer says which colour
 * (Junaid, 2 Jan 2027). Each colour has its place in that photo, in percent: left, top, width, height.
 * The photo itself stays whole. Only for a photo that plainly shows one set per colour; where the
 * name speaks of a tray or a bag (PH-390, 391, 137) nothing is offered until he has said so.
 */
export type Spot = [left: number, top: number, width: number, height: number];
type Shown = { /** Part of the photo's file name: another photo put in the admin ends the list. */ photo: string; colours: Record<string, Spot> };

export const SET_COLOURS: Record<string, Shown> = {
  // PH-313
  nYMAhke3ztkxFUNW4PJC: { photo: 'IMG_20260502_142057', colours: {
    'Mehndi rang': [0, 0, 31, 36], Brown: [31.5, 0, 36, 36], Peach: [68, 0, 32, 36],
    Hara: [0, 37, 31, 35.5], Orange: [31.5, 37, 36, 35.5], 'Halka Jamni': [68, 37, 32, 35.5],
    Laal: [0, 73.5, 31, 26.5], 'Halka Hara': [31.5, 73.5, 36, 26.5], Gulabi: [68, 73.5, 32, 26.5],
  } },
  // PH-112
  dZ4VW2d65Q2NqpNNFBOR: { photo: '7acc431f2cada9e8', colours: {
    Mehroon: [0, 0, 49.5, 49.5], Kala: [50.5, 0, 49.5, 49.5], Silver: [0, 50.5, 49.5, 49.5], Hara: [50.5, 50.5, 49.5, 49.5],
  } },
  // PH-72
  '19KDgZopuaHXHTz2mRPg': { photo: 'b061bc60eafd8fcb', colours: {
    Jamni: [6, 3, 32, 27], Orange: [34.5, 2, 32, 27], 'Mehndi rang': [64, 1, 33, 28],
    Kala: [5, 28, 32, 30], 'Halka Hara': [37, 28, 33, 30], Laal: [68, 28, 32, 30],
    Gulabi: [25, 57, 34, 35], Neela: [60, 57, 38, 34],
  } },
  // PH-73
  eOhdSmFle3lwypjeGAjk: { photo: 'a11b7b917ef50d5a', colours: {
    Laal: [52, 8, 27, 23], Grey: [75, 7, 24, 25], Jamni: [14, 27, 28, 26], 'Mehndi rang': [38, 25, 28, 27], Hara: [62, 24, 29, 27],
    Safaid: [0, 46, 30, 32], Ferozi: [26, 46, 30, 30], Neela: [51, 44, 32, 29], Mehroon: [13, 69, 31, 31], Peach: [41, 67, 34, 33],
  } },
  // PH-74
  hGvn1fqMi7kXUL3ixMez: { photo: '404ff9c91a7e7142', colours: {
    Kala: [2, 2, 30.5, 17.5], Orange: [2, 21.5, 30.5, 17.5], Jamni: [2, 41, 30.5, 17.5], Hara: [2, 60.5, 30.5, 17.5], Ferozi: [2, 80, 30.5, 17.5],
    Peach: [34.5, 2, 31, 22], 'Halka Hara': [34.5, 26.5, 31, 22], Peela: [34.5, 51, 31, 22],
    Golden: [67.5, 2, 30.5, 17.5], Laal: [67.5, 21.5, 30.5, 17.5], Mehroon: [67.5, 41, 30.5, 17.5],
  } },
  // PH-125
  yALKrp394oA4Wj5IYWG7: { photo: 'IMG-20250506-WA0223', colours: {
    Hara: [18, 29, 26, 37], Laal: [59, 29, 28, 35], Mehroon: [8, 0, 26, 16], Gulabi: [61, 0, 24, 13], Orange: [17, 79, 26, 21], Neela: [66, 79, 27, 21],
  } },
  // PH-111
  ONcngni47ciruZWjpwYN: { photo: 'IMG-20250506-WA0292', colours: {
    Peela: [7, 18, 47, 31], Laal: [49, 18, 47, 31], 'Halka Gulabi': [1, 46, 50, 33], Hara: [46, 46, 51, 34], Neela: [3, 0, 50, 18], Gulabi: [48, 0, 50, 18],
  } },
  // PH-130
  '3ENAvVdQY4ccnhN4EbSs': { photo: 'IMG-20250506-WA0241', colours: {
    'Halka Hara': [11, 11, 27, 24], Mehroon: [42, 10, 23, 25], Laal: [67, 10, 25, 25],
    'Mehndi rang': [10, 30, 25, 26], Orange: [41, 30, 25, 26], 'Halka Neela': [67, 30, 27, 26],
    Grey: [6, 55, 26, 29], 'Halka Laal': [39, 55, 27, 29], Gulabi: [71, 55, 27, 29],
  } },
  // PH-129
  NhPDUmWpULZzqGPu7DKV: { photo: 'IMG-20250506-WA0314', colours: {
    Laal: [8, 13, 32, 37], Hara: [31, 13, 33, 37], Neela: [56, 12, 33, 37],
    Ferozi: [9, 64, 31, 36], Jamni: [33, 64, 31, 36], 'Mehndi rang': [57, 63, 30, 36],
  } },
  // PH-128
  w0lRz90oDyajACjP9mkf: { photo: 'IMG-20250506-WA0303', colours: {
    Brown: [24, 3, 44, 34], Gulabi: [4, 33, 41, 33], Kala: [47, 32, 44, 33],
    'Halka Hara': [0, 62, 28, 34], Orange: [28, 62, 35, 36], 'Halka Jamni': [64, 60, 36, 36],
  } },
  // PH-337
  TxAYn4VahpC9T7Tq4tQS: { photo: 'cover_all-9fbb7c82e157', colours: { Golden: [13, 9, 37, 74], Silver: [49.5, 9, 36, 74] } },
};

/** The colours in the photo of this product, unless he has put another photo there. */
export const coloursIn = (id: string, photo: string) => (SET_COLOURS[id] && photo.includes(SET_COLOURS[id].photo) ? SET_COLOURS[id].colours : undefined);
