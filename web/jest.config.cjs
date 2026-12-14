// jest.config.cjs – test settings for the website (npm test).
module.exports = {
    // The tests only check plain logic, so they run in Node with no browser.
    testEnvironment: 'node',
    // Also runs the shared rules' tests from ../shared, so they're tested on every push.
    roots: ['<rootDir>/../shared', '<rootDir>/src'],
    transform: {
        // Babel turns import/export and JSX into code Jest can run, for the Node version in use.
        '\\.[jt]sx?$' : ['babel-jest', { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] }],
    },
};