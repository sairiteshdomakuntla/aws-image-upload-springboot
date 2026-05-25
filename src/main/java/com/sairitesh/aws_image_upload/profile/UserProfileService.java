package com.sairitesh.aws_image_upload.profile;

import com.sairitesh.aws_image_upload.bucket.BucketName;
import com.sairitesh.aws_image_upload.filestore.FileStore;
import org.apache.tika.Tika;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.*;

@Service
public class UserProfileService {

    private final UserProfileDataAccessService userProfileDataAccessService;
    private final FileStore fileStore;

    @Autowired
    public UserProfileService(UserProfileDataAccessService userProfileDataAccessService,
                              FileStore fileStore) {
        this.userProfileDataAccessService = userProfileDataAccessService;
        this.fileStore = fileStore;
    }

    public List<UserProfile> getUserProfiles() {
        return userProfileDataAccessService.getUserProfiles();
    }

    public void uploadUserProfileImage(UUID userProfileId, MultipartFile file) {
        // 1. Check if file is empty
        if (file.isEmpty()) {
            throw new IllegalStateException(
                    "Cannot upload empty file [" + file.getSize() + "]"
            );
        }

        // 2. Sniff the real content type instead of trusting the browser.
        //    Some browsers send "application/octet-stream" for images they
        //    don't recognise; Tika reads the magic bytes.
        String detectedType = detectContentType(file);
        if (!List.of(
                "image/jpeg",
                "image/png",
                "image/gif",
                "image/webp",
                "image/bmp"
        ).contains(detectedType)) {
            throw new IllegalStateException("File must be an image [detected: " + detectedType + "]");
        }

        // 3. Find user
        UserProfile user = userProfileDataAccessService
                .findUserProfileById(userProfileId)
                .orElseThrow(() -> new IllegalStateException(
                        String.format("User profile %s not found", userProfileId)));

        // 4. User metadata kept alongside the object.
        Map<String, String> metadata = new HashMap<>();
        metadata.put("Content-Type", detectedType);
        metadata.put("Content-Length", String.valueOf(file.getSize()));
        if (file.getOriginalFilename() != null) {
            metadata.put("Original-Filename", file.getOriginalFilename());
        }

        // 5. S3 layout:
        //      bucket = sairitesh-image-upload     (DNS-only, no slashes!)
        //      key    = <userProfileId>/<random-uuid>-<originalFilename>
        //    Slashes in the KEY are fine and render as folders in the S3
        //    console; slashes in the BUCKET argument cause PermanentRedirect.
        String bucket = BucketName.PROFILE_IMAGE.getBucketName();
        String key = String.format(
                "%s/%s-%s",
                user.getUserProfileId(),
                UUID.randomUUID(),
                file.getOriginalFilename() != null ? sanitize(file.getOriginalFilename()) : "upload"
        );

        // 6. Upload to S3
        try {
            fileStore.save(
                    bucket,
                    key,
                    Optional.of(metadata),
                    file.getInputStream(),
                    file.getSize(),
                    detectedType
            );
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read uploaded file stream", e);
        }

        // 7. Remember the full S3 key on the profile so subsequent download
        //    requests can find the object without re-deriving the path.
        user.setUserProfileImageLink(key);
    }

    public byte[] downloadUserProfileImage(UUID userProfileId) {
        UserProfile user = userProfileDataAccessService
                .findUserProfileById(userProfileId)
                .orElseThrow(() -> new IllegalStateException(
                        String.format("User profile %s not found", userProfileId)));

        String key = user.getUserProfileImageLink()
                .orElseThrow(() -> new IllegalStateException(
                        "User " + userProfileId + " has no profile image yet"));

        return fileStore.download(BucketName.PROFILE_IMAGE.getBucketName(), key);
    }

    public String downloadUserProfileImageContentType(UUID userProfileId) {
        UserProfile user = userProfileDataAccessService
                .findUserProfileById(userProfileId)
                .orElseThrow(() -> new IllegalStateException(
                        String.format("User profile %s not found", userProfileId)));

        String key = user.getUserProfileImageLink()
                .orElseThrow(() -> new IllegalStateException(
                        "User " + userProfileId + " has no profile image yet"));

        return fileStore.contentType(BucketName.PROFILE_IMAGE.getBucketName(), key);
    }

    private String detectContentType(MultipartFile file) {
        try {
            return new Tika().detect(file.getInputStream(), file.getOriginalFilename());
        } catch (IOException e) {
            return Optional.ofNullable(file.getContentType()).orElse("application/octet-stream");
        }
    }

    // Strip characters that make S3 console URLs unreadable. The random UUID
    // prefix already guarantees uniqueness, so we can be aggressive here.
    private String sanitize(String filename) {
        return filename.replaceAll("[^A-Za-z0-9._-]", "_");
    }
}
