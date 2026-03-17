const { notarize } = require('@electron/notarize')

exports.default = async function notarizing(context) {
  const { electronPlatformName, appOutDir } = context
  if (electronPlatformName !== 'darwin') {
    return
  }

  const appName = context.packager.appInfo.productFilename

  await notarize({
    appPath: `${appOutDir}/${appName}.app`,
    tool: 'notarytool',
    keychainProfile: 'trollie-notarize-profile'
  })
}
