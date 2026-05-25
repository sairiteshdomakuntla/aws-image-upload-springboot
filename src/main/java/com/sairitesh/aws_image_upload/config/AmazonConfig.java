package com.sairitesh.aws_image_upload.config;

import com.amazonaws.auth.AWSCredentials;
import com.amazonaws.auth.AWSStaticCredentialsProvider;
import com.amazonaws.auth.BasicAWSCredentials;
import com.amazonaws.auth.DefaultAWSCredentialsProviderChain;
import com.amazonaws.services.s3.AmazonS3;
import com.amazonaws.services.s3.AmazonS3ClientBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AmazonConfig {

    // Read from application.properties. Defaults blank so the
    // DefaultAWSCredentialsProviderChain (env vars, ~/.aws/credentials,
    // EC2 IAM role, etc.) kicks in when nothing is explicitly set.
    @Value("${aws.access-key:}")
    private String accessKey;

    @Value("${aws.secret-key:}")
    private String secretKey;

    @Value("${aws.region:ap-south-1}")
    private String region;

    @Bean
    public AmazonS3 s3() {
        AmazonS3ClientBuilder builder = AmazonS3ClientBuilder.standard()
                .withRegion(region);

        if (!accessKey.isBlank() && !secretKey.isBlank()) {
            AWSCredentials awsCredentials = new BasicAWSCredentials(accessKey, secretKey);
            builder = builder.withCredentials(new AWSStaticCredentialsProvider(awsCredentials));
        } else {
            // Falls through to env vars, ~/.aws/credentials, IAM role, etc.
            builder = builder.withCredentials(new DefaultAWSCredentialsProviderChain());
        }

        return builder.build();
    }
}
