package com.sairitesh.aws_image_upload.filestore;

import com.amazonaws.AmazonServiceException;
import com.amazonaws.services.s3.AmazonS3;
import com.amazonaws.services.s3.model.ObjectMetadata;
import com.amazonaws.services.s3.model.S3Object;
import com.amazonaws.services.s3.model.S3ObjectInputStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Optional;

@Service
public class FileStore {

    private final AmazonS3 s3;

    @Autowired
    public FileStore(AmazonS3 s3) {
        this.s3 = s3;
    }

    /**
     * Uploads an object to S3.
     *
     * @param bucket  bare bucket name — must not contain slashes. The S3 SDK
     *                resolves this against the region-specific endpoint, so
     *                getting it wrong causes a PermanentRedirect at runtime.
     * @param key     full S3 key. Use forward slashes to make S3 render it as
     *                a folder hierarchy in the console (e.g. "user-uuid/image.png").
     */
    public void save(String bucket,
                     String key,
                     Optional<Map<String, String>> optionalMetadata,
                     InputStream inputStream,
                     long contentLength,
                     String contentType) {
        ObjectMetadata metadata = new ObjectMetadata();
        metadata.setContentLength(contentLength);
        if (contentType != null && !contentType.isBlank()) {
            metadata.setContentType(contentType);
        }
        optionalMetadata.ifPresent(map -> {
            if (!map.isEmpty()) {
                map.forEach(metadata::addUserMetadata);
            }
        });
        try {
            s3.putObject(bucket, key, inputStream, metadata);
        } catch (AmazonServiceException e) {
            throw new IllegalStateException("Failed to store file into S3: " + e.getMessage(), e);
        }
    }

    public byte[] download(String bucket, String key) {
        try (S3Object object = s3.getObject(bucket, key);
             S3ObjectInputStream in = object.getObjectContent()) {
            return in.readAllBytes();
        } catch (AmazonServiceException | IOException e) {
            throw new IllegalStateException("Failed to download file from S3: " + e.getMessage(), e);
        }
    }

    public String contentType(String bucket, String key) {
        try {
            ObjectMetadata metadata = s3.getObjectMetadata(bucket, key);
            String type = metadata.getContentType();
            return (type == null || type.isBlank()) ? "application/octet-stream" : type;
        } catch (AmazonServiceException e) {
            throw new IllegalStateException("Failed to read S3 object metadata: " + e.getMessage(), e);
        }
    }
}
