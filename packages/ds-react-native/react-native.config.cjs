module.exports = {
  dependency: {
    platforms: {
      android: {
        sourceDir: './android',
        packageImportPath: 'import com.fullstackds.input.FsdsInputPackage;',
        packageInstance: 'new FsdsInputPackage()',
      },
      ios: null,
    },
  },
};
