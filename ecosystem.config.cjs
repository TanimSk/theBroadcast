module.exports = {
  apps: [
    {
      name: 'thebroadcast-lorem-ipsum',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        BASE_PATH: '/lorem-ipsum',
        MAX_FILE_SIZE_MB: 25,
      },
    },
  ],
};
