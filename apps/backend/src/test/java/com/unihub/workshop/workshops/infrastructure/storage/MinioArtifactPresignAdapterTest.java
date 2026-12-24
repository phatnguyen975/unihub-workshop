package com.unihub.workshop.workshops.infrastructure.storage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URL;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class MinioArtifactPresignAdapterTest {

    @Test
    void generateDownloadUrl_usesPathStyleAndPublicUrlBase() {
        MinioArtifactPresignAdapter adapter = new MinioArtifactPresignAdapter(
            "http://minio:9000",
            "http://localhost:9000",
            "ap-southeast-1",
            "minioadmin",
            "minioadmin",
            "unihub-csv-drops"
        );

        URL url = adapter.generateDownloadUrl(
            "rejected/org-a/row-reports/exec-1.csv",
            Duration.ofMinutes(15)
        );

        assertEquals("http", url.getProtocol());
        assertEquals("localhost", url.getHost());
        assertEquals(9000, url.getPort());
        assertTrue(
            url.getPath().startsWith("/unihub-csv-drops/rejected/org-a/")
        );
        assertTrue(url.getQuery().contains("X-Amz-Expires=900"));
    }

    @Test
    void generateDownloadUrl_fallsBackToInternalEndpointWhenPublicBaseBlank() {
        MinioArtifactPresignAdapter adapter = new MinioArtifactPresignAdapter(
            "http://localhost:9000",
            " ",
            "ap-southeast-1",
            "minioadmin",
            "minioadmin",
            "unihub-csv-drops"
        );

        URL url = adapter.generateDownloadUrl(
            "rejected/org-a/source-files/students.csv",
            Duration.ofMinutes(10)
        );

        assertEquals("localhost", url.getHost());
        assertTrue(
            url
                .getPath()
                .startsWith(
                    "/unihub-csv-drops/rejected/org-a/source-files/students.csv"
                )
        );
        assertTrue(url.getQuery().contains("X-Amz-Expires=600"));
    }
}
