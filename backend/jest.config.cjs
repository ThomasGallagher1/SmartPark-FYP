const { transcode } = require("node:buffer");
const { transform } = require("../web/jest.config.cjs");

module.exports = {
    testEnvironment: "node",
    roots: ['<rootDir>/src'],
    transform: {
        '\\.[jt]sx?$': ['babel-jest', {presets: [['@babel/preset-env', {targets: {node: 'current'}}]]}],
    },
};