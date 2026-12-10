type CatalogueEntry = (typeof import('./comic-side-stories.json'))[number];
declare const __COMIC_SIDE_STORIES__: Array<CatalogueEntry & { pageDescriptions: string[] }>;

export const sideStories = __COMIC_SIDE_STORIES__.map(story => {
  const imageBase = import.meta.env.BASE_URL + story.directory;
  const scenes = story.pageTitles.map((title, index) => ({ page: index + 1, title }));
  return {
    ...story,
    imageBase,
    pdfUrl: imageBase + story.pdf,
    pageCount: scenes.length,
    scenes,
    sections: scenes.map(scene => ({
      start: scene.page, end: scene.page, kind: 'scene', label: story.label, title: scene.title,
    })),
    links: {},
  };
});

export function findSideStory(id: string | null) {
  return sideStories.find(story => story.id === id);
}
