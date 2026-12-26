import { resolveMediaUrl } from "./resolveMediaUrl";

describe("resolveMediaUrl", () => {
  it("returns undefined for null, undefined, or blank values", () => {
    expect(
      resolveMediaUrl(undefined, "http://192.168.1.10:80"),
    ).toBeUndefined();
    expect(resolveMediaUrl(null, "http://192.168.1.10:80")).toBeUndefined();
    expect(resolveMediaUrl("   ", "http://192.168.1.10:80")).toBeUndefined();
  });

  it("rewrites localhost MinIO /unihub-media/ URLs to the Nginx API gateway base URL", () => {
    const resolved = resolveMediaUrl(
      "http://localhost:9000/unihub-media/workshops/covers/abc.jpg",
      "http://192.168.1.10:80",
    );
    expect(resolved).toBe(
      "http://192.168.1.10:80/unihub-media/workshops/covers/abc.jpg",
    );
  });

  it("rewrites 127.0.0.1 and minio internal hostnames for Android Emulator", () => {
    expect(
      resolveMediaUrl(
        "http://127.0.0.1:9000/unihub-media/users/avatars/u1.png",
        "http://10.0.2.2:80/",
      ),
    ).toBe("http://10.0.2.2:80/unihub-media/users/avatars/u1.png");

    expect(
      resolveMediaUrl(
        "http://minio:9000/unihub-media/users/avatars/u1.png",
        "http://10.0.2.2",
      ),
    ).toBe("http://10.0.2.2/unihub-media/users/avatars/u1.png");
  });

  it("rewrites hostname for non-unihub-media localhost URLs while keeping port", () => {
    expect(
      resolveMediaUrl(
        "http://localhost:9000/other-bucket/file.jpg?sig=1",
        "http://192.168.1.10:80",
      ),
    ).toBe("http://192.168.1.10:9000/other-bucket/file.jpg?sig=1");
  });

  it("preserves external HTTPS CDN URLs and local file:// URIs unchanged", () => {
    expect(
      resolveMediaUrl(
        "https://cdn.unihub.edu/avatars/staff.png",
        "http://192.168.1.10:80",
      ),
    ).toBe("https://cdn.unihub.edu/avatars/staff.png");

    expect(
      resolveMediaUrl(
        "file:///data/user/0/app/cache/photo.jpg",
        "http://192.168.1.10:80",
      ),
    ).toBe("file:///data/user/0/app/cache/photo.jpg");
  });
});
