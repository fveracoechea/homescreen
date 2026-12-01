const filename = /^media\/[a-f0-9]+\.(jpg|png|webp|svg)$/;

/** Only generated public media filenames can enter the fixed-file preview. */
export const StaticMedia = {
  async copy(directory: string) {
    for await (const source of new Bun.Glob("apps/tv/public/media/*").scan()) {
      const relative = source.replace("apps/tv/public/", "");
      if (!filename.test(relative)) throw new Error("Invalid public media filename");
      await Bun.write(`${directory}/${relative}`, Bun.file(source));
    }
  },
};
