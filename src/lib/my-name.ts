import { stored } from './stored';

/** El nombre con el que sueles apuntarte, para no escribirlo en cada grupo. Se guarda en el móvil. */
const KEY = 'my-name';

export const getMyName = () => stored.get(KEY);
export const setMyName = (name: string) => stored.set(KEY, name.trim());
