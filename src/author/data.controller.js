const mongoose = require("mongoose");
const Articlesubmission = require("./articlesubmission");
const ArticleFileSubmission = require("./articlefilesubmission");
const cloudinary = require("../utilities/cloudinary");
const ManuscriptSubmissions = require("./newManuscriptSubmission");
const AllowedEmailAddresses = require("./allowedEmails");
const Stream = require("./streams");
const jwt = require("jsonwebtoken");
const { sendMail } = require("../utilities/emailService");
const telemetry = require("../utilities/telemetry");

const get = (req, res) => {
  res.json({
    message: "Hello Author! 🔐",
  });
};

const successfulSubmissionEmailTemplate = (
  submissionId,
  title,
  authorNames,
  correspondingAuthorName
) => {
  return `Dear Authors,
<br>
The following manuscript has been submitted successfully for possible publication in JISST!
<br>
TITLE: ${title} 
<br>
AUTHORS: ${correspondingAuthorName},${authorNames}
<br>
If any of you desire that your name should not be associated with this submission please e-mail the concern to : jisst@researchfoundation.in
<br>
You can track the status of your manuscript from https://www.jisst.com/my-submissions.
<br>
Your Manuscript No. is: ${submissionId}
<br>
<br>
Regards,
<br>
JISST Editorial Team`;
};

const underRevisionSubmissionEmailTemplate = (
  submissionId,
  title,
  authorNames,
  correspondingAuthorName
) => {
  return `Dear Authors:<br>
The review process on your submission for possible publication in the Journal of Innovation Sciences and Sustainable Technologies is now complete. 
Following the reviews the Editorial Team recommends the revision of this manuscript. Please turn in your revision with a statement of point-by-point replies to the suggestions in the review reports within 15 days. 
You may upload the revised version again to the Editorial Management System.<br>
You may download the reviews by following the link: https://www.jisst.com/my-submissions<br>
Title: ${title} <br>
Manuscript No.: ${submissionId}<br>
Sincerely,<br>
Editorial Team, JISST
`;
};

const rejectedSubmissionEmailTemplate = (
  submissionId,
  title,
  authorNames,
  correspondingAuthorName
) => {
  return `Dear Authors:<br>
The review process on your submission titled “${title}”, for possible publication in the Journal of Innovation Sciences and Sustainable Technologies (JISST), is now complete. 
The review reports may be downloaded by following the link: , which we believe will be useful to improve the content of your manuscript.<br>
As you may notice that all the reviewers have done a great job in reviewing this manuscript and have recommended against the publication of your paper in this journal. 
Accordingly, we must reject this manuscript for publication.<br>
We thank you for thinking of JISST for publication of your research and we hope to receive your future submissions to this journal.<br>
<br>
Sincerely,<br>
Editorial TEAM, JISST
`;
};

const acceptedSubmissionEmailTemplate = (
  submissionId,
  title,
  authorNames,
  correspondingAuthorName
) => {
  return `Dear Authors:<br>
Upon the recommendation of the review committee, we have pleasure in communicating the acceptance of your manuscript titled "${title}", for publication in the Journal of Innovation Sciences and Sustainable Technologies.
This journal requires papers to be type set in LaTex format. For your guidance, Template/Sample files are attached to this mail.<br>
<br>
<b>Important:</b><br>
<ul>
<li>Follow the text width and height specifications as suggested in the Template/Sample files.</li>
<li>Indentation of the paragraphs should be as suggested in the template files.</li>
<li>Captions of the Figures and Tables should be below them as mentioned in the template files.</li>
<li>References should be as in the format specified in the template files.</li>
<li>Download the appropriate copyright transfer statement and return the duly signed document.</li>
</ul>
If you want to place your article in open access category, please download the form <a href='https://res.cloudinary.com/jisst/image/upload/v1722785715/Copyright%20Docs%20for%20Accepted%20Emails/Copyright-OA.pdf'>Copyright-OA.pdf</a>. Open access category articles have a very nominal fee payable by the Authors/Institutions/Research Funding Agencies.
For the open access publication charges please write to the below mentioned E-mail. The authors of open access publications enjoy special privileges as explained in the copyright statement.
Otherwise, use the form <a href='https://res.cloudinary.com/jisst/image/upload/v1722785590/Copyright%20Docs%20for%20Accepted%20Emails/Copyright-General.pdf'>Copyright-General.pdf</a>.<br>
<br>
Please return your Latex, pdf files along with clean and quality figures and tables to the E-mail address: jisst@researchfoundation.in<br>
no later than 2 weeks from the date of receipt of this communication.<br>
<br>
Sincerely,<br>
Editorial TEAM, JISST
<br><br>
Attachments:<br>
1. Sample.pdf: <a href='https://res.cloudinary.com/jisst/image/upload/v1722785817/Copyright%20Docs%20for%20Accepted%20Emails/sample.pdf'>Sample.pdf</a><br>
2. Sample.tex: <a href='https://res.cloudinary.com/jisst/raw/upload/v1722785869/Copyright%20Docs%20for%20Accepted%20Emails/sample.tex'>Sample.tex</a><br>
3. Template.pdf: <a href='https://res.cloudinary.com/jisst/image/upload/v1722786007/Copyright%20Docs%20for%20Accepted%20Emails/template.pdf'>Template.pdf</a><br>
4. Template.tex: <a href='https://res.cloudinary.com/jisst/raw/upload/v1722786008/Copyright%20Docs%20for%20Accepted%20Emails/template.tex'>Template.tex</a><br>
`;
};

const statusUpdateEmailTemplate = (submissionId, status, title, newReviews) => {
  return `Dear Authors,
<br>Your manuscript with Manuscript No. ${submissionId} has been updated.
<br>
Title: ${title}
<br>
Status: ${status}
${
  newReviews
    ? "<br>New reviews have been submitted. Please login to view the reviews."
    : ""
}
<br>
You can track the status of your manuscript from https://www.jisst.com/my-submissions.<br>
<br>
<br>
Regards,
<br>
JISST Editorial Team`;
};

const editorUpdatedEmailTemplate = (submissionId, associateEditor, managingEditor) => {
  return `Greetings of the day!<br>
  You have been assigned as the Associate Editor (${associateEditor}) for the Manuscript No. ${submissionId} by ${managingEditor}.<br>
  Please login to the system and do the needful.<br>
  Link: https://www.jisst.com/my-submissions<br>
  <br>
  Regards,<br>
  JISST Editorial Team`;
};

const editorUnassignedEmailTemplate = (submissionId) => {
  return `Dear Editor:<br>
  You have been unassigned from the manuscript No. ${submissionId} and are no longer responsible for processing this manuscript.<br>
  <br>
  Thanks!<br>
  JISST Editorial Team`;
};

const displayArticle = async (req, res, next) => {
  try {
    const article = await Articlesubmission.findOne(
      { item_id: req.params.id },
      "-fileUrl"
    );
    let view = article.views;
    Articlesubmission.updateOne(
      { item_id: req.params.id },
      { $set: { views: view + 1 } },
      function (err, results) {
        console.log(results.result);
      }
    );
    const updatedArticle = await Articlesubmission.findOne(
      { item_id: req.params.id },
      "-fileUrl"
    );
    console.log("find new article data " + updatedArticle);
    res.json(JSON.stringify(updatedArticle));
  } catch (error) {
    res.status(500);
    next(error);
  }
};

const downloadArticle = async (req, res, next) => {
  try {
    const article = await Articlesubmission.findOne({ item_id: req.params.id });
    let download = article.downloads;
    Articlesubmission.updateOne(
      { item_id: req.params.id },
      { $set: { downloads: download + 1 } },
      function (err, results) {
        console.log(results.result);
      }
    );
    const updatedArticle = await Articlesubmission.findOne(
      { item_id: req.params.id },
      "-fileUrl"
    );
    console.log("download Article " + updatedArticle);
    res.json(JSON.stringify(updatedArticle));
  } catch (error) {
    res.status(500);
    next(error);
  }
};

const getArticlesData = async (req, res, next) => {
  try {
    const articles = await Articlesubmission.find({}, "-fileUrl");
    let data = [];
    articles.forEach(function (ff) {
      if (ff.isTrue && ff.isTrue == true) {
        data.push(ff);
      }
    });
    // console.log(data);
    res.json(data);
  } catch (err) {
    console.log(err);
    next(err);
  }
};

const getDownloadData = async (req, res, next) => {
  try {
    const articles = await Articlesubmission.find({}, "-fileUrl").sort({
      downloads: -1,
      item_id: 1,
    });
    let data = [];
    articles.forEach(function (ff) {
      if (ff.isTrue && ff.isTrue == true) {
        data.push(ff);
      }
    });
    console.log("this is" + data);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

const getViewsData = async (req, res, next) => {
  try {
    const articles = await Articlesubmission.find({}, "-fileUrl").sort({
      views: -1,
      item_id: 1,
    });
    let data = [];
    articles.forEach(function (ff) {
      if (ff.isTrue && ff.isTrue == true) {
        data.push(ff);
      }
    });
    console.log("this is" + data);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

const generateNextArticleItemId = async () => {
  const docs = await Articlesubmission.find(
    { item_id: { $exists: true, $ne: null } },
    "item_id"
  ).lean();
  let maxId = 2021001000;
  for (const doc of docs) {
    const raw = String(doc.item_id || "").trim();
    if (/^\d+$/.test(raw)) {
      const parsed = Number(raw);
      if (Number.isSafeInteger(parsed) && parsed > maxId) {
        maxId = parsed;
      }
    }
  }
  return String(maxId + 1);
};

const getClientIp = (req) => {
  const forwarded =
    req.headers["x-forwarded-for"] ||
    req.headers["x-vercel-forwarded-for"] ||
    req.headers["x-real-ip"];
  let ip = "";
  if (typeof forwarded === "string" && forwarded.trim()) {
    ip = forwarded.split(",")[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ip = String(forwarded[0]).split(",")[0].trim();
  } else {
    ip = (req.socket && req.socket.remoteAddress) || req.ip || "";
  }
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  // Strip port if formatted as IPv4:port
  if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }
  return ip;
};

const parseIpv4ToUint32 = (ip) => {
  if (!ip || typeof ip !== "string") return null;
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
};

const isIpAllowedForVolume = (requestIp, allowedIpRanges, volume) => {
  const ipNum = parseIpv4ToUint32(requestIp);
  if (ipNum === null || !Array.isArray(allowedIpRanges)) return false;

  for (const range of allowedIpRanges) {
    const startNum = parseIpv4ToUint32(range && range.IpRangeStart);
    const endNum = parseIpv4ToUint32(range && range.IpRangeEnd);
    if (startNum === null || endNum === null) continue;
    if (ipNum >= startNum && ipNum <= endNum) {
      if (range.Volumes === undefined || range.Volumes === null) {
        return true;
      }
      const volumes = Array.isArray(range.Volumes) ? range.Volumes.map(String) : [];
      if (volumes.includes("*") || volumes.includes(volume)) {
        return true;
      }
    }
  }
  return false;
};

const extractOptionalTokenEmail = (req) => {
  let token = "";
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  } else if (typeof req.headers.accesstoken === "string" && req.headers.accesstoken.trim()) {
    token = req.headers.accesstoken.trim();
  }

  if (!token) {
    return { hasToken: false, email: null };
  }

  try {
    const decoded = jwt.decode(token, { complete: true });
    const payload = decoded && decoded.payload;
    if (!payload) {
      return { hasToken: true, email: null };
    }
    const email =
      payload.email ||
      (payload.user_metadata && payload.user_metadata.email) ||
      null;
    return { hasToken: true, email: email ? String(email).trim() : null };
  } catch (err) {
    return { hasToken: true, email: null };
  }
};

const isEmailInVolumeAllowList = (requestEmail, allowList, volume) => {
  if (!requestEmail || !Array.isArray(allowList)) return false;
  const normalizedEmail = requestEmail.toLowerCase();

  const matchesList = (entry) =>
    entry &&
    Array.isArray(entry.EmailIds) &&
    entry.EmailIds.some((id) => String(id || "").trim().toLowerCase() === normalizedEmail);

  const masterEntry = allowList.find((entry) => String(entry.Volume) === "*");
  if (matchesList(masterEntry)) {
    return true;
  }

  const volumeEntry = allowList.find((entry) => String(entry.Volume) === volume);
  return matchesList(volumeEntry);
};

const getPublicViewVolumes = () => {
  const configured =
    process.env.PUBLIC_VIEW_VOLUMES !== undefined
      ? process.env.PUBLIC_VIEW_VOLUMES
      : process.env.PublicViewVolumes !== undefined
      ? process.env.PublicViewVolumes
      : "1,2";
  if (String(configured).trim().toLowerCase() === "none") {
    return [];
  }
  return Array.from(
    new Set(
      String(configured)
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
    )
  );
};

const getArticlePdfUrl = async (req, res, next) => {
  try {
    const publicViewVolumes = getPublicViewVolumes();
    if (String((req.query && req.query.accessPolicy) || "") === "true") {
      return res.status(200).json(publicViewVolumes);
    }

    const itemId = String((req.query && req.query.item_id) || "").trim();
    if (!itemId) {
      return res.status(400).send("item_id query parameter is required.");
    }

    const article = await Articlesubmission.findOne({ item_id: itemId }).lean();
    if (!article || !article.fileUrl || !String(article.fileUrl).trim()) {
      return res.status(404).send("File Not found");
    }

    const volume = String(article.vol_issue || "").split(".")[0].trim();

    const isDownloadRequest = String((req.query && req.query.download) || "").toLowerCase() === "true";

    // Public view-only volumes (e.g. Volumes 1 & 2) never require IP or email allowlist.
    // Open access articles allow public viewing for all, while explicit download requests
    // still follow the same IP / subscriber email allowlist check as other volumes.
    if (publicViewVolumes.includes(volume) || (article.isOpenAccess === true && !isDownloadRequest)) {
      return res.status(200).type("text/plain").send(article.fileUrl);
    }

    const requestIp = getClientIp(req);

    const ipDoc = await mongoose.connection.db
      .collection("AllowedIpAddresses")
      .findOne({});
    const allowedIpRanges = (ipDoc && ipDoc.AllowList) || [];

    if (isIpAllowedForVolume(requestIp, allowedIpRanges, volume)) {
      return res.status(200).type("text/plain").send(article.fileUrl);
    }

    const { hasToken, email: requestEmail } = extractOptionalTokenEmail(req);
    if (!hasToken) {
      return res
        .status(400)
        .send(
          `Your IP (${requestIp || "unknown"}) is not allowed. Please login/sign-up with google if you have individual access.`
        );
    }

    if (!requestEmail) {
      return res
        .status(400)
        .send("Invalid token format. Unable to extract email from token.");
    }

    const emailDoc =
      (await mongoose.connection.db
        .collection("AllowedEmailAddresses")
        .findOne({ AllowList: { $exists: true } })) ||
      (await mongoose.connection.db
        .collection("AllowedEmailAddresses")
        .findOne({}));
    const allowedEmails = (emailDoc && emailDoc.AllowList) || [];

    if (!isEmailInVolumeAllowList(requestEmail, allowedEmails, volume)) {
      return res
        .status(400)
        .send(
          `Your IP (${requestIp || "unknown"}) and ${requestEmail} is not allowed for this volume`
        );
    }

    return res.status(200).type("text/plain").send(article.fileUrl);
  } catch (error) {
    console.error("Error resolving article PDF URL:", error);
    telemetry.captureException(error, { tags: { action: "get_article_pdf_url" } });
    res.status(500);
    next(error);
  }
};

const articleSubmissionData = async (req, res, next) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "Only admins can upload articles." });
    }

    const title = String(req.body.title || "").trim();
    const author = String(req.body.author || "").trim();
    const volIssue = String(req.body.vol_issue || "").trim();
    const abstract = String(req.body.abstract || "").trim();

    if (!title || !author || !volIssue || !abstract) {
      return res.status(400).json({
        success: false,
        message: "Title, author, volume/issue, and abstract are required.",
      });
    }

    const itemId =
      req.body.item_id && String(req.body.item_id).trim()
        ? String(req.body.item_id).trim()
        : await generateNextArticleItemId();

    const articleSubmission = new Articlesubmission({
      title,
      author,
      aboutAuthor: String(req.body.aboutAuthor || "").trim(),
      jname: String(req.body.jname || "").trim(),
      research: String(req.body.research || "Original Research").trim(),
      keywords: String(req.body.keywords || "").trim(),
      abstract,
      receivedDate: String(req.body.receivedDate || "").trim(),
      citethisArticle: String(req.body.citethisArticle || "").trim(),
      vol_issue: volIssue,
      isOpenAccess: Boolean(req.body.isOpenAccess),
      isTrue: req.body.isTrue !== undefined ? Boolean(req.body.isTrue) : true,
      item_id: itemId,
    });

    const saved = await articleSubmission.save();
    telemetry.track("article_uploaded", {
      email,
      articleId: String(saved._id),
      item_id: saved.item_id,
      vol_issue: saved.vol_issue,
      isOpenAccess: saved.isOpenAccess,
    });

    return res.status(201).json({ ...saved.toObject(), success: true });
  } catch (error) {
    console.error("Error saving article submission:", error);
    telemetry.captureException(error, { tags: { action: "article_submission" } });
    res.status(500).json({ success: false, message: "Failed to save article." });
  }
};

const extractCloudinaryInfoFromUrl = (url) => {
  if (!url || typeof url !== "string") return null;
  const match = url.match(
    /res\.cloudinary\.com\/[^/]+\/(image|raw|video)\/upload\/(?:v\d+\/)?(.+)$/i
  );
  if (!match) return null;
  const resourceType = match[1].toLowerCase();
  let publicId = decodeURIComponent(match[2].split("?")[0]);
  if (resourceType === "image") {
    publicId = publicId.replace(/\.[^/.]+$/, "");
  }
  return publicId ? { publicId, resourceType } : null;
};

const getAdminStatus = async (req, res) => {
  try {
    const { hasToken, email } = extractOptionalTokenEmail(req);
    if (!hasToken || !email) {
      return res.status(200).json({ isAdmin: false });
    }
    const isAdmin = Boolean(await isAdminByEmail(email));
    return res.status(200).json({ isAdmin });
  } catch (error) {
    console.error("Error checking admin status:", error);
    return res.status(200).json({ isAdmin: false });
  }
};

const updateArticle = async (req, res, next) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "Only admins can edit articles." });
    }

    const itemId = String((req.params && req.params.id) || "").trim();
    if (!itemId) {
      return res
        .status(400)
        .json({ success: false, message: "Article item_id is required." });
    }

    const existing = await Articlesubmission.findOne({ item_id: itemId });
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Article not found." });
    }

    const title = String(req.body.title || "").trim();
    const author = String(req.body.author || "").trim();
    const volIssue = String(req.body.vol_issue || "").trim();
    const abstract = String(req.body.abstract || "").trim();

    if (!title || !author || !volIssue || !abstract) {
      return res.status(400).json({
        success: false,
        message: "Title, author, volume/issue, and abstract are required.",
      });
    }

    const updateFields = {
      title,
      author,
      aboutAuthor: String(req.body.aboutAuthor || "").trim(),
      jname: String(req.body.jname || "").trim(),
      research: String(req.body.research || existing.research || "Original Research").trim(),
      keywords: String(req.body.keywords || "").trim(),
      abstract,
      receivedDate: String(req.body.receivedDate || "").trim(),
      citethisArticle: String(req.body.citethisArticle || "").trim(),
      vol_issue: volIssue,
      isOpenAccess: Boolean(req.body.isOpenAccess),
    };

    if (req.body.isTrue !== undefined) {
      updateFields.isTrue = Boolean(req.body.isTrue);
    }

    const updated = await Articlesubmission.findOneAndUpdate(
      { _id: existing._id },
      { $set: updateFields },
      { new: true }
    );

    const sanitized =
      updated && typeof updated.toObject === "function"
        ? updated.toObject()
        : { ...(updated || {}) };
    delete sanitized.fileUrl;

    telemetry.track("article_updated", {
      email,
      articleId: String(existing._id),
      item_id: itemId,
      vol_issue: volIssue,
      isOpenAccess: updateFields.isOpenAccess,
    });

    return res.status(200).json({ success: true, article: sanitized });
  } catch (error) {
    console.error("Error updating article:", error);
    telemetry.captureException(error, { tags: { action: "article_updated" } });
    return res
      .status(500)
      .json({ success: false, message: "Failed to update article." });
  }
};

const articleFileSubmission = async (req, res, next) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "Only admins can upload article files." });
    }

    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: "PDF file is required." });
    }

    const formId = String((req.body && req.body.formId) || "").trim();
    if (!formId) {
      return res
        .status(400)
        .json({ success: false, message: "formId is required." });
    }

    const existingArticle = await Articlesubmission.findById(formId);
    if (!existingArticle) {
      return res
        .status(404)
        .json({ success: false, message: "Article record not found." });
    }

    // Capture old PDF reference before replacing it in the database
    const oldFileId = existingArticle.fileId || null;
    const oldFileUrl = existingArticle.fileUrl || null;
    let oldCloudinaryInfo = null;
    if (oldFileId) {
      try {
        const oldFileDoc = await ArticleFileSubmission.findById(oldFileId);
        if (oldFileDoc && oldFileDoc.cloudinary_id) {
          const urlInfo = extractCloudinaryInfoFromUrl(oldFileDoc.avatar || oldFileUrl);
          oldCloudinaryInfo = {
            publicId: oldFileDoc.cloudinary_id,
            resourceType: (urlInfo && urlInfo.resourceType) || "image",
          };
        }
      } catch (lookupErr) {
        console.warn("Could not look up previous ArticleFileSubmission:", lookupErr);
      }
    }
    if (!oldCloudinaryInfo && oldFileUrl) {
      oldCloudinaryInfo = extractCloudinaryInfoFromUrl(oldFileUrl);
    }

    // 1. Upload new PDF to Cloudinary
    const uploadResult = await cloudinary.uploader.upload(req.file.path, {
      folder: "Articles",
    });

    // 2. Save new file record and update article in MongoDB with new URL
    const articlefilesubmission = new ArticleFileSubmission({
      filename: req.file.originalname,
      avatar: uploadResult.secure_url,
      cloudinary_id: uploadResult.public_id,
      formId,
    });

    const savedFile = await articlefilesubmission.save();
    const updatedArticle = await Articlesubmission.findOneAndUpdate(
      { _id: formId },
      {
        $set: {
          fileId: String(savedFile._id),
          fileUrl: savedFile.avatar,
        },
      },
      { new: true }
    );

    // 3. Only after DB is updated, delete the old PDF from Cloudinary
    let oldPdfDeleted = false;
    if (
      oldCloudinaryInfo &&
      oldCloudinaryInfo.publicId &&
      oldCloudinaryInfo.publicId !== uploadResult.public_id
    ) {
      try {
        let destroyRes = await cloudinary.uploader.destroy(
          oldCloudinaryInfo.publicId,
          { resource_type: oldCloudinaryInfo.resourceType || "image" }
        );
        if (
          destroyRes &&
          destroyRes.result === "not found" &&
          (oldCloudinaryInfo.resourceType || "image") === "image"
        ) {
          destroyRes = await cloudinary.uploader.destroy(
            oldCloudinaryInfo.publicId,
            { resource_type: "raw" }
          );
        }
        oldPdfDeleted = Boolean(destroyRes && destroyRes.result === "ok");
      } catch (destroyErr) {
        console.error("Failed to delete previous PDF from Cloudinary:", destroyErr);
        telemetry.captureException(destroyErr, {
          tags: { action: "delete_old_article_pdf" },
        });
      }
    }

    if (oldFileId && String(oldFileId) !== String(savedFile._id)) {
      try {
        await ArticleFileSubmission.findByIdAndDelete(oldFileId);
      } catch (deleteDocErr) {
        console.warn("Failed to remove old ArticleFileSubmission record:", deleteDocErr);
      }
    }

    const sanitizedArticle =
      updatedArticle && typeof updatedArticle.toObject === "function"
        ? updatedArticle.toObject()
        : { ...(updatedArticle || {}) };
    delete sanitizedArticle.fileUrl;

    telemetry.track("article_file_uploaded", {
      email,
      articleId: formId,
      item_id: sanitizedArticle && sanitizedArticle.item_id,
      replacedOldPdf: Boolean(oldCloudinaryInfo),
      oldPdfDeleted,
    });

    return res.status(200).json({
      ...savedFile.toObject(),
      success: true,
      oldPdfDeleted,
      article: sanitizedArticle,
    });
  } catch (error) {
    console.error("Error uploading article file:", error);
    telemetry.captureException(error, { tags: { action: "article_file_submission" } });
    res.status(500).json({ success: false, message: "Failed to upload article PDF." });
  }
};

const submitManuscript = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;
    // Upload file to Cloudinary
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: "ManuscriptSubmissions",
    });
    const generateCustomId = async () => {
      // Take the highest number already used for the current year instead of the
      // most recently created document, whose _id may have been renamed to
      // another year and would otherwise restart the counter at 0001.
      const year = new Date().getFullYear().toString().slice(-2);
      const latestResult = await ManuscriptSubmissions.findOne(
        { _id: { $regex: `^${year}-\\d{4}$` } },
        { _id: 1 },
        { sort: { _id: -1 } }
      );
      if (!latestResult) {
        return `${year}-0001`;
      }
      const latestNumber = parseInt(latestResult._id.split("-")[1], 10);
      return `${year}-${(latestNumber + 1).toString().padStart(4, "0")}`;
    };

    const customId = await generateCustomId();

    // Create and save the article
    const newArticle = new ManuscriptSubmissions({
      _id: customId,
      submittedBy: email,
      title: req.body.title,
      authors: req.body.authors,
      abstract: req.body.abstract,
      keywords: req.body.keywords,
      status: "Submission Received",
      articleUrl: result.url, // URL from Cloudinary
      correspondingAuthorName: req.body.correspondingAuthorName,
      articleAuthorEmails: req.body.articleAuthorEmails,
      submissionFor: req.body.submissionFor,
      articleType: req.body.articleType,
      articleStream: req.body.articleStream,
      managingEditor: await getManagingEditorFromStream(req.body.articleStream),
    });

    const resp = await newArticle.save();

    // join email list as a comma separated string
    let ccString = newArticle.managingEditor;
    // append author emails to cc list if not empty or null
    if (resp.articleAuthorEmails) ccString += `, ${resp.articleAuthorEmails}`;

    await sendMail(
      email,
      ccString,
      `Manuscript Submitted`,
      successfulSubmissionEmailTemplate(
        resp._id,
        resp.title,
        resp.authors,
        resp.correspondingAuthorName
      )
    );

    telemetry.track("audit", {
      action: "manuscript_submitted",
      email,
      submissionId: resp._id,
      title: resp.title,
      articleStream: resp.articleStream,
    });

    res.status(201).json({ submissionId: resp._id });
  } catch (error) {
    console.error("Error submitting article:", error);
    telemetry.captureException(error, { tags: { action: "manuscript_submitted" } });
    res.status(500).json({ message: "Error submitting article" + error });
  }
};

const getManuscripts = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Query for manuscripts submitted by the extracted email
    const isAdmin = await isAdminByEmail(email);
    const isAssociateEditor = await isAssociateEditorByEmail(email);
    let manuscripts = [];

    if (!isAdmin && !isAssociateEditor) {
      // Reviewer identities are confidential and must not be exposed to authors
      manuscripts = await ManuscriptSubmissions.find({
        submittedBy: email,
      }).select("-reviewers").exec();
      let coAuthorManuscripts = await ManuscriptSubmissions.find(
        {
          articleAuthorEmails: {
            $regex: new RegExp(`\\b${email}\\b`, "i"),
          },
        },
        "_id title authors status submissionFor"
      ).exec();

      manuscripts = manuscripts.concat(coAuthorManuscripts);
    } else if (isAdmin) {
      manuscripts = await ManuscriptSubmissions.find({}).exec();
    } else if (isAssociateEditor) {
      manuscripts = await ManuscriptSubmissions.find({
        associateEditor: email,
      }).exec();
    }

    // Respond with the list of manuscripts
    res.status(200).json({ submissions: manuscripts, isAdmin: isAdmin, isAssociateEditor: isAssociateEditor });
  } catch (error) {
    console.error("Error fetching manuscripts:", error);
    res.status(500).json({ message: "Error fetching manuscripts" });
  }
};
const submitRevision = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;
    const isAdmin = await isAdminByEmail(email);
    const isOriginalSubmitter = email === req.body.submittedBy;
    // return error if not the submitting author or an admin
    if (!isOriginalSubmitter && !isAdmin) {
      res.status(401).json({ message: "Unauthorized to submit revision" });
      return;
    }
    const submitterType = isOriginalSubmitter ? "the author" : "an admin";

    //Upload file to Cloudinary
    const revisionUploadResult = await cloudinary.uploader.upload(
      req.file.path,
      {
        folder: "ManuscriptSubmissions",
      }
    );

    const submissionId = req.params.id;
    const result = await ManuscriptSubmissions.findByIdAndUpdate(submissionId, {
      $push: { revisionUrls: revisionUploadResult.url },
    });

    let toString = result?.managingEditor;
    if(result?.associateEditor) {
      toString = toString + ", " + result.associateEditor;
    }
    await sendMail(
      toString,
      email,
      `Revision Submitted`,
      `Revision for Manuscript No. ${submissionId} has been submitted by ${submitterType}. Please review the revision.`
    );
    telemetry.track("audit", {
      action: "revision_submitted",
      email,
      submissionId,
    });
    res.status(200).json(result);
  } catch (error) {
    console.error("Error submitting article:", error);
    telemetry.captureException(error, { tags: { action: "revision_submitted" } });
    res.status(500).json({ message: "Error submitting article" + error });
  }
};

const getAssociateEditors = async (req, res) => {
  try {   
    var associateEditors = await AllowedEmailAddresses.findOne(
      { "ManuscriptMailingList.Name": "AssociateEditors" },
      { "ManuscriptMailingList.$": 1 }
    ).then((doc) => {
      if (doc && doc.ManuscriptMailingList.length > 0) {
        // Assuming there could be multiple matches and you want the first
        return (emailIds = doc.ManuscriptMailingList[0].EmailIds);
      }
      return [];
    });
    // return associateEditors
    res.status(200).json({ associateEditors: associateEditors });
  } catch (error) {
    console.error("Error updating manuscript:", error);
    res
      .status(500)
      .json({ message: "Error getting associate editors" + error });
  }
};

const getManagingEditors = async (req, res) => {
  try {
    var managingEditors = await AllowedEmailAddresses.findOne(
      { "ManuscriptMailingList.Name": "ManagingEditors" },
      { "ManuscriptMailingList.$": 1 }
    ).then((doc) => {
      if (doc && doc.ManuscriptMailingList.length > 0) {
        return doc.ManuscriptMailingList[0].EmailIds;
      }
      return [];
    });
    res.status(200).json({ managingEditors: managingEditors });
  } catch (error) {
    console.error("Error getting managing editors:", error);
    res
      .status(500)
      .json({ message: "Error getting managing editors" + error });
  }
};

const DEFAULT_STREAMS = [
  "Computer Science, Information Technology, Robotics",
  "Mathematics, Modeling, Simulations",
  "Life Sciences, Bio Informatics, Bio Technology",
  "Pedagogies and Techniques",
  "Indian Knowledge System- Innovations",
  "Science News and Notes",
  "Nanochemistry for a Sustainable Future: Innovations in Material Design",
  "Edge Intelligence for Internet of Things - Algorithms, Architectures and Applications",
];

const getStreams = async (req, res) => {
  try {
    const docs = await Stream.find({}, { name: 1, _id: 0 }).exec();
    const streams = docs.map((d) => d.name);
    res.status(200).json({
      streams: streams.length > 0 ? streams : DEFAULT_STREAMS,
    });
  } catch (error) {
    console.error("Error getting streams:", error);
    res.status(500).json({ message: "Error getting streams: " + error });
  }
};

const addStream = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Only admins can add streams
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to add stream" });
      return;
    }

    const stream = (req.body.stream || "").trim();
    if (!stream) {
      res.status(400).json({ message: "Stream name is required" });
      return;
    }

    // Seed the built-in defaults on first use so they aren't lost.
    const count = await Stream.countDocuments();
    if (count === 0) {
      await Stream.insertMany(DEFAULT_STREAMS.map((name) => ({ name })));
    }

    // Case-insensitive duplicate check
    const existingStreams = await Stream.find({}, { name: 1, _id: 0 }).exec();
    if (existingStreams.some((s) => s.name.toLowerCase() === stream.toLowerCase())) {
      res.status(409).json({ message: "This stream already exists" });
      return;
    }

    await Stream.create({ name: stream });

    telemetry.track("audit", { action: "stream_added", email, stream });
    res.status(201).json({ message: "Stream added successfully", stream });
  } catch (error) {
    console.error("Error adding stream:", error);
    telemetry.captureException(error, { tags: { action: "stream_added" } });
    res.status(500).json({ message: "Error adding stream: " + error });
  }
};

const updateEditorsInManuscript = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;
    // return error if not admin
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to update manuscript" });
      return;
    }

    const submissionId = req.params.id;
    // Admins may explicitly assign a managing editor; otherwise default to the
    // acting admin's email (preserves previous behaviour).
    const managingEditor = req.body.managingEditor || email;
    const associateEditor =
      typeof req.body.associateEditor === "string"
        ? req.body.associateEditor.trim()
        : "";
    const result = await ManuscriptSubmissions.findByIdAndUpdate(submissionId, {
      managingEditor: managingEditor,
      associateEditor: associateEditor,
    });
    if (!result) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }
    const normalizeEmail = (value) =>
      typeof value === "string" ? value.trim().toLowerCase() : "";
    const previousAssociateEditor = result.associateEditor?.trim() || "";
    const isAssociateEditorChanged =
      normalizeEmail(previousAssociateEditor) !== normalizeEmail(associateEditor);

    if (previousAssociateEditor && isAssociateEditorChanged) {
      await sendMail(
        previousAssociateEditor,
        managingEditor,
        `Associate Editor Assignment Removed`,
        editorUnassignedEmailTemplate(submissionId)
      );
    }

    if (associateEditor && isAssociateEditorChanged) {
      await sendMail(
        associateEditor,
        managingEditor,
        `Action Required: Manuscript Assigned`,
        editorUpdatedEmailTemplate(submissionId, associateEditor, managingEditor)
      );
    }
    res.status(200).json(result);
  } catch (error) {
    console.error("Error updating manuscript:", error);
    res.status(500).json({ message: "Error updating manuscript" + error });
  }
};

const updateManuscript = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;
    // return error if not admin
    const isAdmin = await isAdminByEmail(email);
    const isAssociateEditor = await isAssociateEditorByEmail(email);
    if (!isAdmin && !isAssociateEditor) {
      res.status(401).json({ message: "Unauthorized to update manuscript" });
      return;
    }

    const submissionId = req.params.id;
    const status = req.body.status;
    let result = null;
    const reviewUrls = [];
    let newReviews = false;
    // Loop thorough req.files and upload each file to Cloudinary and wait for the entire process to complete
    for (let i = 0; i < req.files?.length; i++) {
      newReviews = true;
      const file = req.files[i];
      const uploadResult = await cloudinary.uploader.upload(file.path, {
        folder: "ManuscriptSubmissions",
      });
      reviewUrls.push(uploadResult.url);
    }

    result = await ManuscriptSubmissions.findByIdAndUpdate(submissionId, {
      status: status,
      $push: { reviewUrls: reviewUrls },
    });

    // Send mail for updated status to the author
    let ccString = email + `, ${result?.managingEditor}`;
    // append associate editor to cc list if not empty or null
    if (result?.associateEditor) 
    {
        ccString += `, ${result.associateEditor}`;
    }

    // append author emails to cc list if not empty or null
    if (result.articleAuthorEmails)
      ccString += `, ${result.articleAuthorEmails}`;

    if (status === "Accepted") {
      await sendMail(
        result.submittedBy,
        ccString,
        `Submission Status Updated`,
        acceptedSubmissionEmailTemplate(
          submissionId,
          result.title,
          result.authors,
          result.correspondingAuthorName
        )
      );
    } else if (status === "Under Revision") {
      await sendMail(
        result.submittedBy,
        ccString,
        `Submission Status Updated`,
        underRevisionSubmissionEmailTemplate(
          submissionId,
          result.title,
          result.authors,
          result.correspondingAuthorName
        )
      );
    } else if (status === "Rejected") {
      await sendMail(
        result.submittedBy,
        ccString,
        `Submission Status Updated`,
        rejectedSubmissionEmailTemplate(
          submissionId,
          result.title,
          result.authors,
          result.correspondingAuthorName
        )
      );
    } else {
      await sendMail(
        result.submittedBy,
        ccString,
        `Submission Status Updated`,
        statusUpdateEmailTemplate(
          submissionId,
          status,
          result.title,
          newReviews
        )
      );
    }
    telemetry.track("audit", {
      action: "manuscript_status_updated",
      email,
      submissionId,
      status,
      newReviews,
    });
    res.status(200).json(result);
  } catch (error) {
    console.error("Error updating manuscript:", error);
    telemetry.captureException(error, { tags: { action: "manuscript_status_updated" } });
    res.status(500).json({ message: "Error updating manuscript" + error });
  }
};

async function isAdminByEmail(email) {
  return await AllowedEmailAddresses.findOne(
    { "ManuscriptMailingList.Name": "AdminList" },
    { "ManuscriptMailingList.$": 1 }
  ).then((doc) => {
    if (doc && doc.ManuscriptMailingList.length > 0) {
      // Assuming there could be multiple matches and you want the first
      const emailIds = doc.ManuscriptMailingList[0].EmailIds;
      return emailIds.includes(email);
    }
    return false;
  });
}

async function isAssociateEditorByEmail(email) {
  return await AllowedEmailAddresses.findOne(
    { "ManuscriptMailingList.Name": "AssociateEditors" },
    { "ManuscriptMailingList.$": 1 }
  ).then((doc) => {
    if (doc && doc.ManuscriptMailingList.length > 0) {
      const emailIds = doc.ManuscriptMailingList[0].EmailIds.map((emailId) => emailId.email);
      return emailIds.includes(email);
    }
    return false;
  });
}

const extractEmailFromToken = (req, res) => {
  const bearer = req.headers.authorization;
  if (!bearer) {
    return res
      .status(401)
      .json({ message: "Authorization header is required" });
  }
  const bearerToken = bearer.split(" ");
  const token = bearerToken[1];
  try {
    // Decode token and extract email without secret
    var decoded = jwt.decode(token, { complete: true });

    if (!decoded) {
      return res
        .status(401)
        .json({ message: "Invalid authorization token. Please login" });
    }
  } catch (error) {
    return res
      .status(401)
      .json({ message: "Invalid authorization token. Please login again" });
  }
  // Extract email from token
  const email = decoded.payload.email;
  return email;
};

// Post Calls for Admin

const newsubmissionData = async (req, res, next) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "Only admins can perform this action." });
    }

    req.body.ref_id = req.userId;
    this.id = req.userId;
    console.log(`ref id` + req.body.ref_id);

    let newsubmission = new Newsubmission(req.body);
    console.log(`data` + newsubmission);

    newsubmission.save((err, newuser) => {
      if (err) {
        console.log(err);
        res.json({ success: false, msg: "failed to register user" });
      } else {
        res.json({ success: true });
      }
    });
  } catch (error) {
    res.status(500);
    next(error);
  }
};

const newfilesubmissionData = async (req, res, next) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "Only admins can perform this action." });
    }

    req.body.ref_id = this.id;
    console.log(`ref id` + req.body.ref_id);
    let result;
    if (req.file) result = await cloudinary.uploader.upload(req.file.path);
    else console.log(`upload plzzz`);
    console.log(`result` + result);
    delete req.body.image;
    let newfilesubmission = new NewFilesubmission({
      avatar: result.secure_url,
      cloudinary_id: result.public_id,
      ref_id: this.id,
    });
    console.log(`data` + newfilesubmission);
    newfilesubmission.save((err, newuser) => {
      if (err) {
        console.log(err);
        res.json({ success: false, msg: "failed to register user" });
      } else {
        res.json({ success: true });
      }
    });
  } catch (error) {
    res.status(500);
    next(error);
  }
};

const DEFAULT_MANAGING_EDITOR = "madhu2376@gmail.com";

const getManagingEditorFromStream = async (stream) => {
  try {
    const managingEditors = await AllowedEmailAddresses.findOne(
      { "ManuscriptMailingList.Name": "ManagingEditors" },
      { "ManuscriptMailingList.$": 1 }
    ).then((doc) => {
      if (doc && doc.ManuscriptMailingList.length > 0) {
        return doc.ManuscriptMailingList[0].EmailIds;
      }
      return [];
    });
    const editor = managingEditors.find(
      (e) => Array.isArray(e.streams) && e.streams.includes(stream)
    );
    return editor ? editor.email : DEFAULT_MANAGING_EDITOR;
  } catch (error) {
    console.error("Error resolving managing editor from stream:", error);
    return DEFAULT_MANAGING_EDITOR;
  }
}

const getArchivedManuscripts = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Check if user is admin
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to view archived manuscripts" });
      return;
    }

    // Get all accepted manuscripts
    const manuscripts = await ManuscriptSubmissions.find({ status: "Accepted" }).exec();
    res.status(200).json({ archivedManuscripts: manuscripts });
  } catch (error) {
    console.error("Error fetching archived manuscripts:", error);
    res.status(500).json({ message: "Error fetching archived manuscripts" + error });
  }
};

const updateArchiveDetails = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Check if user is admin
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to update archive details" });
      return;
    }

    const submissionId = req.params.id;
    const { volume, issue } = req.body;

    // Validate that volume and issue are provided
    if (!volume || !issue) {
      res.status(400).json({ message: "Volume and issue are required" });
      return;
    }

    // Find the manuscript and check if it's accepted
    const manuscript = await ManuscriptSubmissions.findById(submissionId);
    if (!manuscript) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }

    if (manuscript.status !== "Accepted") {
      res.status(400).json({ message: "Only accepted manuscripts can be archived with volume and issue" });
      return;
    }

    // Update volume and issue
    const result = await ManuscriptSubmissions.findByIdAndUpdate(
      submissionId,
      { volume: volume, issue: issue },
      { new: true }
    );

    res.status(200).json({ message: "Archive details updated successfully", manuscript: result });
  } catch (error) {
    console.error("Error updating archive details:", error);
    res.status(500).json({ message: "Error updating archive details: " + error });
  }
};

const updateManuscriptNumber = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Only admins can change the manuscript number
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to change manuscript number" });
      return;
    }

    const currentId = req.params.id;
    const newId = (req.body.newId || "").trim();

    // Validate format YY-NNNN (e.g. 25-0001)
    if (!/^\d{2}-\d{4}$/.test(newId)) {
      res.status(400).json({
        message: "Manuscript number must be in the format YY-NNNN (e.g. 25-0001)",
      });
      return;
    }
    if (newId === currentId) {
      res.status(400).json({ message: "New manuscript number is the same as the current one" });
      return;
    }

    // Ensure the current manuscript exists
    const existingDoc = await ManuscriptSubmissions.findById(currentId).lean();
    if (!existingDoc) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }

    // Ensure the target number is not already taken
    const conflict = await ManuscriptSubmissions.findById(newId).lean();
    if (conflict) {
      res.status(409).json({ message: `Manuscript number ${newId} already exists` });
      return;
    }

    // _id is immutable in MongoDB, so clone the document under the new _id
    // (raw insert preserves the original createdAt/updatedAt), then delete the old one.
    const clone = { ...existingDoc, _id: newId };
    await ManuscriptSubmissions.collection.insertOne(clone);
    await ManuscriptSubmissions.deleteOne({ _id: currentId });

    telemetry.track("audit", {
      action: "manuscript_number_changed",
      email,
      oldId: currentId,
      newId,
    });

    res.status(200).json({
      message: "Manuscript number updated successfully",
      oldId: currentId,
      newId,
    });
  } catch (error) {
    console.error("Error updating manuscript number:", error);
    telemetry.captureException(error, { tags: { action: "manuscript_number_changed" } });
    res.status(500).json({ message: "Error updating manuscript number: " + error });
  }
};

const addAssociateEditor = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Only admins can add associate editors
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to add associate editor" });
      return;
    }

    const { name, email: editorEmail, streams } = req.body;

    // Validate required fields
    if (!name || !name.trim()) {
      res.status(400).json({ message: "Name is required" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!editorEmail || !emailRegex.test(editorEmail)) {
      res.status(400).json({ message: "A valid email is required" });
      return;
    }
    if (!Array.isArray(streams) || streams.length === 0) {
      res.status(400).json({ message: "At least one stream is required" });
      return;
    }

    // Reject duplicate email
    const existing = await AllowedEmailAddresses.findOne(
      { "ManuscriptMailingList.Name": "AssociateEditors" },
      { "ManuscriptMailingList.$": 1 }
    ).then((doc) => {
      if (doc && doc.ManuscriptMailingList.length > 0) {
        return doc.ManuscriptMailingList[0].EmailIds.some(
          (e) => e.email === editorEmail
        );
      }
      return false;
    });
    if (existing) {
      res.status(409).json({ message: "An associate editor with this email already exists" });
      return;
    }

    const newEditor = {
      name: name.trim(),
      email: editorEmail.trim(),
      streams: streams,
    };

    await AllowedEmailAddresses.findOneAndUpdate(
      { "ManuscriptMailingList.Name": "AssociateEditors" },
      { $push: { "ManuscriptMailingList.$.EmailIds": newEditor } }
    );

    telemetry.track("audit", {
      action: "associate_editor_added",
      email,
      editorEmail: newEditor.email,
    });

    res.status(201).json({ message: "Associate editor added successfully", editor: newEditor });
  } catch (error) {
    console.error("Error adding associate editor:", error);
    telemetry.captureException(error, { tags: { action: "associate_editor_added" } });
    res.status(500).json({ message: "Error adding associate editor: " + error });
  }
};

const addManagingEditor = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Only admins can add managing editors
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to add managing editor" });
      return;
    }

    const { name, email: editorEmail, streams } = req.body;

    // Validate required fields
    if (!name || !name.trim()) {
      res.status(400).json({ message: "Name is required" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!editorEmail || !emailRegex.test(editorEmail)) {
      res.status(400).json({ message: "A valid email is required" });
      return;
    }
    if (!Array.isArray(streams) || streams.length === 0) {
      res.status(400).json({ message: "At least one stream is required" });
      return;
    }

    // Load existing managing editors (null means the list doesn't exist yet)
    const existingList = await AllowedEmailAddresses.findOne(
      { "ManuscriptMailingList.Name": "ManagingEditors" },
      { "ManuscriptMailingList.$": 1 }
    ).then((doc) => {
      if (doc && doc.ManuscriptMailingList.length > 0) {
        return doc.ManuscriptMailingList[0].EmailIds;
      }
      return null;
    });
    const currentEditors = existingList || [];

    // Reject duplicate email
    if (currentEditors.some((e) => e.email === editorEmail.trim())) {
      res.status(409).json({ message: "A managing editor with this email already exists" });
      return;
    }

    // Enforce one managing editor per stream
    const takenStream = streams.find((stream) =>
      currentEditors.some(
        (e) => Array.isArray(e.streams) && e.streams.includes(stream)
      )
    );
    if (takenStream) {
      res.status(409).json({
        message: `The stream "${takenStream}" already has a managing editor assigned`,
      });
      return;
    }

    const newEditor = {
      name: name.trim(),
      email: editorEmail.trim(),
      streams: streams,
    };

    if (existingList === null) {
      // Managing editors list doesn't exist yet: create it on the main document.
      await AllowedEmailAddresses.findOneAndUpdate(
        { "ManuscriptMailingList.Name": "AdminList" },
        {
          $push: {
            ManuscriptMailingList: {
              Name: "ManagingEditors",
              EmailIds: [newEditor],
            },
          },
        }
      );
    } else {
      await AllowedEmailAddresses.findOneAndUpdate(
        { "ManuscriptMailingList.Name": "ManagingEditors" },
        { $push: { "ManuscriptMailingList.$.EmailIds": newEditor } }
      );
    }

    telemetry.track("audit", {
      action: "managing_editor_added",
      email,
      editorEmail: newEditor.email,
    });

    res.status(201).json({ message: "Managing editor added successfully", editor: newEditor });
  } catch (error) {
    console.error("Error adding managing editor:", error);
    telemetry.captureException(error, { tags: { action: "managing_editor_added" } });
    res.status(500).json({ message: "Error adding managing editor: " + error });
  }
};

const deleteReview = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Only admins can delete reviews
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to delete review" });
      return;
    }

    const submissionId = req.params.id;
    const { url } = req.body;
    if (!url) {
      res.status(400).json({ message: "Review url is required" });
      return;
    }

    const result = await ManuscriptSubmissions.findByIdAndUpdate(
      submissionId,
      { $pull: { reviewUrls: url, reviewLabels: { url } } },
      { new: true }
    );
    if (!result) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }

    telemetry.track("audit", {
      action: "review_deleted",
      email,
      submissionId,
      url,
    });

    res.status(200).json({ message: "Review deleted successfully", manuscript: result });
  } catch (error) {
    console.error("Error deleting review:", error);
    telemetry.captureException(error, { tags: { action: "review_deleted" } });
    res.status(500).json({ message: "Error deleting review: " + error });
  }
};

const deleteRevision = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Only admins can delete revisions
    const isAdmin = await isAdminByEmail(email);
    if (!isAdmin) {
      res.status(401).json({ message: "Unauthorized to delete revision" });
      return;
    }

    const submissionId = req.params.id;
    const { url } = req.body;
    if (!url) {
      res.status(400).json({ message: "Revision url is required" });
      return;
    }

    const result = await ManuscriptSubmissions.findByIdAndUpdate(
      submissionId,
      { $pull: { revisionUrls: url, revisionLabels: { url } } },
      { new: true }
    );
    if (!result) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }

    telemetry.track("audit", {
      action: "revision_deleted",
      email,
      submissionId,
      url,
    });

    res.status(200).json({ message: "Revision deleted successfully", manuscript: result });
  } catch (error) {
    console.error("Error deleting revision:", error);
    telemetry.captureException(error, { tags: { action: "revision_deleted" } });
    res.status(500).json({ message: "Error deleting revision: " + error });
  }
};

const renameReview = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Admins and associate editors can rename reviews
    const isAdmin = await isAdminByEmail(email);
    const isAssociateEditor = await isAssociateEditorByEmail(email);
    if (!isAdmin && !isAssociateEditor) {
      res.status(401).json({ message: "Unauthorized to rename review" });
      return;
    }

    const submissionId = req.params.id;
    const { url } = req.body;
    const label = typeof req.body.label === "string" ? req.body.label.trim() : "";
    if (!url) {
      res.status(400).json({ message: "Review url is required" });
      return;
    }

    const manuscript = await ManuscriptSubmissions.findById(submissionId);
    if (!manuscript) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }
    if (!manuscript.reviewUrls || !manuscript.reviewUrls.includes(url)) {
      res.status(404).json({ message: "Review not found on this manuscript" });
      return;
    }

    // Remove any existing label for this url, then add the new one (unless empty = reset to default)
    await ManuscriptSubmissions.findByIdAndUpdate(submissionId, {
      $pull: { reviewLabels: { url } },
    });
    const result = label
      ? await ManuscriptSubmissions.findByIdAndUpdate(
          submissionId,
          { $push: { reviewLabels: { url, label } } },
          { new: true }
        )
      : await ManuscriptSubmissions.findById(submissionId);

    telemetry.track("audit", {
      action: "review_renamed",
      email,
      submissionId,
      url,
      label,
    });

    res.status(200).json({ message: "Review renamed successfully", manuscript: result });
  } catch (error) {
    console.error("Error renaming review:", error);
    telemetry.captureException(error, { tags: { action: "review_renamed" } });
    res.status(500).json({ message: "Error renaming review: " + error });
  }
};

const renameRevision = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    // Admins and associate editors can rename revisions
    const isAdmin = await isAdminByEmail(email);
    const isAssociateEditor = await isAssociateEditorByEmail(email);
    if (!isAdmin && !isAssociateEditor) {
      res.status(401).json({ message: "Unauthorized to rename revision" });
      return;
    }

    const submissionId = req.params.id;
    const { url } = req.body;
    const label = typeof req.body.label === "string" ? req.body.label.trim() : "";
    if (!url) {
      res.status(400).json({ message: "Revision url is required" });
      return;
    }

    const manuscript = await ManuscriptSubmissions.findById(submissionId);
    if (!manuscript) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }
    if (!manuscript.revisionUrls || !manuscript.revisionUrls.includes(url)) {
      res.status(404).json({ message: "Revision not found on this manuscript" });
      return;
    }

    // Remove any existing label for this url, then add the new one (unless empty = reset to default)
    await ManuscriptSubmissions.findByIdAndUpdate(submissionId, {
      $pull: { revisionLabels: { url } },
    });
    const result = label
      ? await ManuscriptSubmissions.findByIdAndUpdate(
          submissionId,
          { $push: { revisionLabels: { url, label } } },
          { new: true }
        )
      : await ManuscriptSubmissions.findById(submissionId);

    telemetry.track("audit", {
      action: "revision_renamed",
      email,
      submissionId,
      url,
      label,
    });

    res.status(200).json({ message: "Revision renamed successfully", manuscript: result });
  } catch (error) {
    console.error("Error renaming revision:", error);
    telemetry.captureException(error, { tags: { action: "revision_renamed" } });
    res.status(500).json({ message: "Error renaming revision: " + error });
  }
};

const MAX_REVIEWERS = 3;
const REVIEWER_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const updateReviewers = async (req, res) => {
  try {
    const email = extractEmailFromToken(req, res);
    if (res.statusCode === 401) return;

    const isAdmin = await isAdminByEmail(email);
    const isAssociateEditor = await isAssociateEditorByEmail(email);
    if (!isAdmin && !isAssociateEditor) {
      res.status(401).json({ message: "Unauthorized to update reviewers" });
      return;
    }

    if (!Array.isArray(req.body.reviewers)) {
      res.status(400).json({ message: "reviewers must be an array" });
      return;
    }

    const reviewers = req.body.reviewers
      .map((r) => ({
        name: typeof r?.name === "string" ? r.name.trim() : "",
        email: typeof r?.email === "string" ? r.email.trim() : "",
      }))
      .filter((r) => r.name || r.email);

    if (reviewers.length > MAX_REVIEWERS) {
      res.status(400).json({ message: `A maximum of ${MAX_REVIEWERS} reviewers is allowed` });
      return;
    }
    const invalid = reviewers.find((r) => !r.name || !REVIEWER_EMAIL_REGEX.test(r.email));
    if (invalid) {
      res.status(400).json({ message: "Each reviewer requires a name and a valid e-mail" });
      return;
    }

    const submissionId = req.params.id;
    const manuscript = await ManuscriptSubmissions.findById(submissionId);
    if (!manuscript) {
      res.status(404).json({ message: "Manuscript not found" });
      return;
    }
    if (!isAdmin && manuscript.associateEditor !== email) {
      res.status(401).json({ message: "Unauthorized to update reviewers for this manuscript" });
      return;
    }

    const result = await ManuscriptSubmissions.findByIdAndUpdate(
      submissionId,
      { reviewers },
      { new: true }
    );

    telemetry.track("audit", {
      action: "reviewers_updated",
      email,
      submissionId,
      reviewerCount: reviewers.length,
    });

    res.status(200).json({ message: "Reviewers updated successfully", manuscript: result });
  } catch (error) {
    console.error("Error updating reviewers:", error);
    telemetry.captureException(error, { tags: { action: "reviewers_updated" } });
    res.status(500).json({ message: "Error updating reviewers: " + error });
  }
};


module.exports = {
  get,
  getAdminStatus,
  articleSubmissionData,
  updateArticle,
  articleFileSubmission,
  getArticlePdfUrl,
  getArticlesData,
  getDownloadData,
  getViewsData,
  displayArticle,
  downloadArticle,
  submitManuscript,
  submitRevision,
  getManuscripts,
  updateManuscript,
  newsubmissionData,
  newfilesubmissionData,
  updateEditorsInManuscript,
  getAssociateEditors,
  getManagingEditors,
  getStreams,
  addStream,
  getArchivedManuscripts,
  updateArchiveDetails,
  updateManuscriptNumber,
  addAssociateEditor,
  addManagingEditor,
  deleteReview,
  deleteRevision,
  renameReview,
  renameRevision,
  updateReviewers,
};
