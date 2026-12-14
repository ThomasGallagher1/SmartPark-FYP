// jest.config.cjs – test settings for the backend (npm test).
// The next two lines are unused (VS Code added them automatically). To remove after the demo.
const { transcode } = require("node:buffer");
const { transform } = require("../web/jest.config.cjs");
 
module.exports = {
    // The backend runs in Node, so its tests do too.
    testEnvironment: "node",
    // Only the backend's own tests (the shared tests already run from web).
    roots: ['<rootDir>/src'],
    transform: {
        // Babel turns import/export into code Jest can run, for the Node version in use.
        '\\.[jt]sx?$': ['babel-jest', {presets: [['@babel/preset-env', {targets: {node: 'current'}}]]}],
    },
};