export default {
  output: "standalone",
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination:
          (process.env.HOTEL_API_ORIGIN || "http://127.0.0.1:18080") +
          "/api/v1/:path*/",
      },
    ];
  },
};
