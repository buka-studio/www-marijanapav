interface BookPictureSize {
  width: number;
  height: number;
}

// a page's whole face, drawn for it at that many texels: nothing, and the page is pictured as it is laid out
type BookPagePicture = (size: BookPictureSize) => Promise<ImageBitmap | undefined>;

export type { BookPagePicture, BookPictureSize };
