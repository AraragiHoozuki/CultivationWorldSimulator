declare const contentIdBrand: unique symbol;

export type ContentId = string & { readonly [contentIdBrand]: 'ContentId' };

const CONTENT_ID_PATTERN = /^[a-z][a-z0-9_.-]{0,63}:[a-z][a-z0-9_.-]{0,63}$/;

export function isContentId(value: string): value is ContentId {
  return CONTENT_ID_PATTERN.test(value);
}

export function parseContentId(value: string): ContentId {
  if (!isContentId(value)) {
    throw new Error(`非法内容 ID：${value}`);
  }
  return value;
}

export function createContentId(namespace: string, name: string): ContentId {
  return parseContentId(`${namespace}:${name}`);
}
