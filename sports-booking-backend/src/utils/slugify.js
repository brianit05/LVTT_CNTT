/**
 * Utility chuyển đổi chuỗi tiếng Việt thành slug thân thiện với URL (Clean URL)
 */
const slugifyVietnamese = (str) => {
  if (!str) return '';
  let slug = str.toString().toLowerCase().trim();

  slug = slug
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/[ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴ]/g, 'a')
    .replace(/[ÈÉẸẺẼÊỀẾỆỂỄ]/g, 'e')
    .replace(/[ÌÍỊỈĨ]/g, 'i')
    .replace(/[ÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠ]/g, 'o')
    .replace(/[ÙÚỤỦŨƯỪỨỰỬỮ]/g, 'u')
    .replace(/[ỲÝỴỶỸ]/g, 'y')
    .replace(/Đ/g, 'd');

  slug = slug.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  slug = slug.replace(/[^a-z0-9\s-]/g, '');

  slug = slug.replace(/[\s-]+/g, '-');

  slug = slug.replace(/^-+|-+$/g, '');

  return slug || 'san';
};

/**
 * Sinh unique slug không bị trùng trong cơ sở dữ liệu
 */
const generateUniqueSlug = async (Model, text, currentId = null) => {
  const baseSlug = slugifyVietnamese(text);
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const query = { slug };
    if (currentId) {
      query._id = { $ne: currentId };
    }
    const existing = await Model.findOne(query).select('_id').lean();
    if (!existing) {
      return slug;
    }
    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
};

module.exports = {
  slugifyVietnamese,
  generateUniqueSlug,
};
