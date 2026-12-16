const fs = require('node:fs');

function createTemplateModule ({ templates, outputPath }) {
  const values = Object.fromEntries(Object.entries(templates).map(([name, filePath]) => [name, fs.readFileSync(filePath, 'utf8')]));
  const source = `const ArtitalkTemplates = ${JSON.stringify(values)};

ArtitalkTemplates.render = function (name, values) {
  return ArtitalkTemplates[name].replace(/{{([A-Za-z0-9]+)}}/g, function (_placeholder, key) {
    const value = values[key] == null ? '' : String(values[key]);
    if (key === 'id' && !/^[a-zA-Z0-9_-]+$/.test(value)) return '';
    if (key === 'avatar' && !/^(https?:|\\/)/i.test(value)) return '';
    if (['nickname', 'os', 'avatar'].includes(key)) {
      return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    return value;
  });
};
`;

  fs.writeFileSync(outputPath, source);
}

module.exports = { createTemplateModule };
