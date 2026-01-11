/** @type {import('@dhis2/cli-app-scripts').D2Config} */
const config = {
    type: 'app',
    entryPoints: {
        app: './src/App.jsx',
    },
    baseUrl: 'https://research.im.dhis2.org/in5320g14',
    apiVersion: 42,
    direction: 'auto',
};
module.exports = config;
