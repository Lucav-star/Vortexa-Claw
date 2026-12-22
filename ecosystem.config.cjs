/**
 * VORTEXA CLAW — PM2 Ecosystem Configuration (24/7 VPS Auto-Restart)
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
      min_uptime: "10s",
      max_restarts: 50,
      restart_delay: 2000,
      exp_backoff_restart_delay: 200,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      listen_timeout: 10000,
      out_file: "./logs/pm2-out.log",
      error_file: "./logs/pm2-error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
