const PICTURE_WAIT_MS = 20_000;

const loaded = (picture: HTMLImageElement): Promise<boolean> =>
  new Promise((resolve) => {
    const finish = () => resolve(picture.naturalWidth > 0);
    if (picture.complete) return finish();
    picture.addEventListener('load', finish);
    picture.addEventListener('error', finish);
    setTimeout(finish, PICTURE_WAIT_MS);
  });

export interface PreparedPages {
  lengths: Map<string, number>;
  missingPictures: number;
}

// Waits for pictures and fonts, then counts the pages of the contents and of every chapter.
export async function preparePages(book: HTMLElement): Promise<PreparedPages> {
  book.classList.add('measuring');
  try {
    const pictures = await Promise.all(Array.from(book.querySelectorAll('img')).map(loaded));
    // Reading a size makes the browser ask for the fonts it needs.
    void book.offsetHeight;
    await document.fonts.ready;
    const flows = Array.from(book.querySelectorAll<HTMLElement>('.flow'));
    return {
      lengths: new Map(flows.map((flow) => [flow.dataset.key ?? '', Math.max(1, Math.round(flow.scrollWidth / flow.clientWidth))])),
      missingPictures: pictures.filter((isLoaded) => !isLoaded).length,
    };
  } finally {
    book.classList.remove('measuring');
  }
}
