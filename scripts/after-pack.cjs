const fs = require('node:fs');
const path = require('node:path');

/**
 * Custom afterPack hook that embeds Nobsidian's multi-resolution icon and
 * Windows version metadata into Nobsidian.exe using `resedit` directly,
 * avoiding winCodeSign 7z symlink extraction issues on unprivileged Windows hosts.
 */
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') {
    return;
  }

  const productFilename = context.packager.appInfo.productFilename || 'Nobsidian';
  const productName = context.packager.appInfo.productName || 'Nobsidian';
  const versionStr = context.packager.appInfo.version || '0.1.0';
  const exePath = path.join(context.appOutDir, `${productFilename}.exe`);
  const iconPath = path.resolve(context.packager.projectDir, 'build', 'icon.ico');

  if (!fs.existsSync(exePath)) {
    throw new Error(`[after-pack] Executable not found: ${exePath}`);
  }
  if (!fs.existsSync(iconPath)) {
    throw new Error(`[after-pack] Icon file not found: ${iconPath}`);
  }

  const ResEdit = require('resedit');
  const exeData = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(exeData, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(iconPath));
  const existingGroups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const targetGroups =
    existingGroups.length > 0 ? existingGroups : [{ id: 1, lang: 1033 }];

  const iconDataList = iconFile.icons.map((item) => item.data);
  for (const group of targetGroups) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
      res.entries,
      group.id,
      group.lang,
      iconDataList,
    );
  }

  const versionParts = versionStr
    .split(/[.+-]/)
    .slice(0, 4)
    .map((part) => {
      const n = Number.parseInt(part, 10);
      return Number.isFinite(n) && n >= 0 ? Math.min(65535, n) : 0;
    });
  while (versionParts.length < 4) {
    versionParts.push(0);
  }

  const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const vi = viList[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const langs = vi.getAvailableLanguages();
  const targetLangs =
    langs.length > 0 ? langs : [{ lang: 1033, codepage: 1200 }];

  vi.setFileVersion(
    versionParts[0],
    versionParts[1],
    versionParts[2],
    versionParts[3],
    targetLangs[0].lang,
  );
  vi.setProductVersion(
    versionParts[0],
    versionParts[1],
    versionParts[2],
    versionParts[3],
    targetLangs[0].lang,
  );

  for (const langInfo of targetLangs) {
    vi.setStringValues(langInfo, {
      ProductName: productName,
      FileDescription: productName,
      InternalName: productFilename,
      OriginalFilename: `${productFilename}.exe`,
      CompanyName: productName,
    });
  }
  vi.outputToResourceEntries(res.entries);

  res.outputResource(exe);
  const outBuf = Buffer.from(exe.generate());
  fs.writeFileSync(exePath, outBuf);
  console.log(
    `[after-pack] Embedded build/icon.ico & version info (${versionStr}) into ${path.basename(exePath)}.`,
  );
};
