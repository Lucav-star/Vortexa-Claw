/**
 * VORTEXA CLAW — PM2 Ecosystem Configuration
 */
module.exports = {
  apps: [
    {
      name: "vortexa-claw",
      script: "./index.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      out_file: "./logs/pm2-out.log",
      error_file: "./logs/pm2-error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
