package com.sairitesh.aws_image_upload.bucket;

public enum BucketName {
    PROFILE_IMAGE("sairitesh-image-upload");

    private final String bucketName;

    BucketName(String bucketName) {
        this.bucketName = bucketName;
    }

    public String getBucketName() {
        return bucketName;
    }
}
