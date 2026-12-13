package com.assetstree.jira.ao;

import net.java.ao.Entity;
import net.java.ao.schema.Indexed;
import net.java.ao.schema.NotNull;
import net.java.ao.schema.StringLength;
import net.java.ao.schema.Table;
import net.java.ao.schema.Unique;

import java.util.Date;

@Table("AST_NODE")
public interface AssetEntity extends Entity {
    @NotNull
    @StringLength(255)
    String getName();

    void setName(String name);

    @NotNull
    @Unique
    @StringLength(32)
    String getObjectKey();

    void setObjectKey(String objectKey);

    @StringLength(StringLength.UNLIMITED)
    String getDescription();

    void setDescription(String description);

    @NotNull
    @Indexed
    @StringLength(64)
    String getTypeKey();

    void setTypeKey(String typeKey);

    @NotNull
    @StringLength(32)
    String getStatus();

    void setStatus(String status);

    @Indexed
    Integer getParentId();

    void setParentId(Integer parentId);

    int getSortOrder();

    void setSortOrder(int sortOrder);

    Date getCreated();

    void setCreated(Date created);

    Date getUpdated();

    void setUpdated(Date updated);

    @StringLength(255)
    String getCreatedBy();

    void setCreatedBy(String createdBy);

    @StringLength(255)
    String getUpdatedBy();

    void setUpdatedBy(String updatedBy);

    @NotNull
    @Indexed
    @StringLength(80)
    String getProjectKey();

    void setProjectKey(String projectKey);

    @Indexed
    @StringLength(255)
    String getCustodianKey();

    void setCustodianKey(String custodianKey);

    /** Person the equipment was handed to. Empty on a place. */
    @Indexed
    @StringLength(255)
    String getIssuedKey();

    void setIssuedKey(String issuedKey);

    /** Equipment types pinned to this place. Newline-separated type keys. Empty until someone adds a type here. */
    @StringLength(StringLength.UNLIMITED)
    String getOfferedTypes();

    void setOfferedTypes(String offeredTypes);

    /** png, jpeg, or empty when this equipment has no card picture. */
    @StringLength(16)
    String getCardImage();

    void setCardImage(String cardImage);

    /** png, jpeg, or empty when this equipment has no photo on the card. */
    @StringLength(16)
    String getPhoto();

    void setPhoto(String photo);

    /** 1 when this place and everything inside it is hidden from people without the secret right. */
    int getSecret();

    void setSecret(int secret);

    /** Id from an external CMDB. Empty until a discovery import sets it. */
    @Indexed
    @StringLength(120)
    String getExternalKey();

    void setExternalKey(String externalKey);

    /** When the object was moved to the trash. Empty while it is in the tree. */
    @Indexed
    Date getDeletedAt();

    void setDeletedAt(Date deletedAt);

    /** Account that moved the object to the trash. */
    @StringLength(255)
    String getDeletedBy();

    void setDeletedBy(String deletedBy);

    /** Place icon key. Empty uses the type icon. */
    @StringLength(64)
    String getMarkIcon();

    void setMarkIcon(String markIcon);

    /** Place color in #RRGGBB. Empty uses the type color. */
    @StringLength(16)
    String getMarkColor();

    void setMarkColor(String markColor);

    /**
     * The object whose delete put this row in the trash.
     * Restoring that object brings this row back with it.
     */
    Integer getTrashRootId();

    void setTrashRootId(Integer trashRootId);
}
