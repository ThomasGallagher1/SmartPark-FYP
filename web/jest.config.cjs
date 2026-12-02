module.exports = {
    testEnvironment: 'node',
    roots: ['<rootDir>/../shared', '<rootDir>/src'],
    transform: {
        '\\.[jt]sx?$' : ['babel-jest', { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] }],
    },
};
