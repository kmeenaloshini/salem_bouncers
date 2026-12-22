//D:\salem-bouncers\salem-bouncers\src\portals\admin\pages\GalleryPage.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, MouseEvent } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Camera, Check, ChevronLeft, Crown, ChevronRight, CloudUpload, Eye,
  Image as ImageIcon, LayoutGrid, Loader2, Pencil, Plus, Search, ShieldCheck,
  Sparkles, Trash2, Upload, Users, X,
} from "lucide-react";
import { DM_Sans, Space_Grotesk } from "next/font/google";

const headingFont = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const bodyFont = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

type GalleryImage = { id: number; title: string; category: string; url: string; date: string };

// Never treat an uploaded file name as a photo title. Only show a title
// that was intentionally entered by the user.
const getPhotoTitle = (value: unknown, imageUrl?: string): string => {
  if (typeof value !== "string") return "";
  const title = value.trim();
  if (!title) return "";

  // Hide filename-like values even when the CDN URL has a different name.
  // Examples: BOUNCERS.JPEG, team-photo.jpg, image_01.PNG.
  if (/\.(?:jpe?g|png|webp|gif|avif|heic|bmp|svg)$/i.test(title)) return "";

  const cleanUrl = (imageUrl || "").split("?")[0];
  const fileName = decodeURIComponent(cleanUrl.split("/").pop() || "");
  const fileNameWithoutExtension = fileName.replace(/\.[^.]+$/, "");
  const normalize = (text: string) => text.trim().toLowerCase().replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[\s_-]+/g, "");

  return fileName && normalize(title) === normalize(fileNameWithoutExtension) ? "" : title;
};

type Category = { id: number | string; name: string };

const DEFAULT_CATEGORIES = [
  "Event Security",
  "VIP Protection",
  "Crowd Control",
  "Corporate Security",
  "Our Team",
  "Other Events",
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 70, x: -30, rotate: -6, scale: 0.9, filter: "blur(8px)" },
  visible: {
    opacity: 1, y: 0, x: 0, rotate: 0, scale: 1, filter: "blur(0px)",
    transition: { type: "spring" as const, stiffness: 90, damping: 14 },
  },
  exit: { opacity: 0, scale: 0.8, y: 30, rotate: 5, transition: { duration: 0.25 } },
};


/* Put your real bouncer photos here (files inside /public), e.g. ["/bouncers/1.jpg", "/bouncers/2.jpg", "/bouncers/3.jpg"].
   If this list is empty, the hero uses your Security / Team / Events gallery photos. */
const HERO_PHOTOS: string[] = [
  "/images/gallery/event-security.png",
  "/images/gallery/personal-security.jpg",
  "/images/gallery/welcome-staff.jpg",
];

const SERVICES = [
  { title: "Event Security", text: "Trained guards for concerts, weddings and public events.", cls: "sb-ico-a", icon: <ShieldCheck size={26} /> },
  { title: "VIP Protection", text: "Discreet close protection and controlled entry points.", cls: "sb-ico-b", icon: <Crown size={26} /> },
  { title: "Crowd Control", text: "Organised queues, barricades and safe movement.", cls: "sb-ico-c", icon: <Users size={26} /> },
];

const formatDate = (date: string) => {
  if (!date) return "Recently added";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Recently added";
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

/* ANIMATED NUMBER */

function AnimatedNumber({ value }: { value: number }) {
  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, { stiffness: 65, damping: 18 });
  const rounded = useTransform(springValue, (latest) => Math.round(latest));
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const controls = animate(motionValue, value, { duration: 1.5, ease: [0.22, 1, 0.36, 1] });
    const unsubscribe = rounded.on("change", (latest) => setDisplay(latest));
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [value, motionValue, rounded]);

  return <>{display}</>;
}

/* 3D GALLERY CARD */

function GalleryCard({
  image, index, onOpen, onEdit, onDelete,
}: {
  image: GalleryImage;
  index: number;
  onOpen: () => void;
  onEdit: (event: MouseEvent<HTMLButtonElement>) => void;
  onDelete: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springX = useSpring(rotateX, { stiffness: 180, damping: 17, mass: 0.5 });
  const springY = useSpring(rotateY, { stiffness: 180, damping: 17, mass: 0.5 });

  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    rotateY.set(((x - rect.width / 2) / (rect.width / 2)) * 11);
    rotateX.set(-((y - rect.height / 2) / (rect.height / 2)) * 11);
  };

  const resetTilt = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <motion.article
      layout
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      onClick={onOpen}
      className={`gallery-card gallery-card-${index % 6}`}
      style={{ rotateX: springX, rotateY: springY, transformPerspective: 1000 }}
      whileHover={{ y: -12, scale: 1.025, transition: { type: "spring", stiffness: 250, damping: 18 } }}
      whileTap={{ scale: 0.98 }}
    >
      <div className="gallery-card-inner">
        <motion.img
          src={image.url}
          alt={image.title || ""}
          className="gallery-card-image"
          loading="lazy"
          whileHover={{ scale: 1.16, transition: { duration: 0.75, ease: "easeOut" } }}
        />

        <div className="gallery-card-shine" />
        <div className="gallery-card-glow" />
        <span className="gc-spark gc-spark-1" />
        <span className="gc-spark gc-spark-2" />
        <span className="gc-spark gc-spark-3" />

        <div className="gallery-card-overlay">
          <div className="gallery-card-top">
            <motion.span
              className="gallery-card-tag"
              initial={{ y: -12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 + index * 0.04 }}
            >
              <span className="gallery-tag-dot" />
              {image.category}
            </motion.span>

            <motion.span className="gallery-card-eye" whileHover={{ scale: 1.15, rotate: 12 }}>
              <Eye size={17} />
            </motion.span>
          </div>

          <div className="gallery-card-bottom gallery-card-bottom-actions">
            {image.id > 0 && (
              <motion.button
                className="gallery-card-delete"
                aria-label={`Edit ${image.title || "photo"}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onEdit(event);
                }}
                whileHover={{ scale: 1.15, rotate: 8 }}
                whileTap={{ scale: 0.85 }}
                style={{ marginRight: 9, background: "#f5d84f", color: "#292d2b" }}
              >
                <Pencil size={16} />
              </motion.button>
            )}
            <motion.button
              className="gallery-card-delete"
              aria-label={`Delete ${image.title}`}
              onClick={(event) => {
                event.stopPropagation();
                onDelete(event);
              }}
              whileHover={{ scale: 1.15, rotate: -10 }}
              whileTap={{ scale: 0.85 }}
            >
              <Trash2 size={16} />
            </motion.button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

export default function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [editingImage, setEditingImage] = useState<GalleryImage | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GalleryImage | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  /* FETCH GALLERY */

  const fetchGallery = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/gallery", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load gallery");

      const data = await response.json();
      const rawServerImages: GalleryImage[] = Array.isArray(data) ? data : data.images || [];
      // Cache-buster: the image URL stays the same after an edit, so without this
      // the browser keeps showing the old cached picture.
      const version = Date.now();
      const serverImages: GalleryImage[] = rawServerImages.map((image) => ({
        ...image,
        url:
          image.id > 0
            ? `${image.url}${image.url.includes("?") ? "&" : "?"}v=${version}`
            : image.url,
        title: getPhotoTitle(image.title, image.url),
      }));
      // Admin Gallery displays only images uploaded by the admin.
      // No demo/sample images are added to the gallery.
      setImages(serverImages);
    } catch (error) {
      console.error("Gallery loading error:", error);
      setImages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGallery();
  }, [fetchGallery]);

  /* CATEGORIES */

  const seeding = useRef(false);

  const fetchCategories = useCallback(async () => {
    const load = async (): Promise<Category[]> => {
      const response = await fetch("/api/admin/gallery/categories", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Category load failed (${response.status})`);
      return data.categories || [];
    };

    try {
      let list = await load();

      // Add the new default set once, without deleting or changing existing categories.
      // A versioned key allows this update to run even if the older seed already ran.
      const seedKey = "sb-categories-seeded-v2";
      if (!seeding.current && !localStorage.getItem(seedKey)) {
        seeding.current = true;
        try {
          for (const name of DEFAULT_CATEGORIES) {
            const alreadyExists = list.some(
              (item) => item.name.trim().toLowerCase() === name.toLowerCase()
            );
            if (alreadyExists) continue;

            const response = await fetch("/api/admin/gallery/categories", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name }),
            });
            // 409 means the category already exists.
            if (!response.ok && response.status !== 409) {
              throw new Error(`Could not create ${name} (${response.status})`);
            }
          }
          localStorage.setItem(seedKey, "1");
          list = await load();
        } finally {
          seeding.current = false;
        }
      }

      setCategories(list);
      setUploadCategory((current) =>
        list.some((item) => item.name === current) ? current : list[0]?.name ?? ""
      );
    } catch (error) {
      console.error("Category loading error:", error);
      showToast(error instanceof Error ? error.message : "Unable to load categories");
    }
  }, [showToast]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name || savingCategory) return;

    const exists = ["All", ...categories.map((item) => item.name)].some(
      (item) => item.toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      showToast("This category already exists");
      return;
    }

    setSavingCategory(true);
    try {
      const response = await fetch("/api/admin/gallery/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Unable to add category (${response.status})`);
      }
      setNewCategory("");
      await fetchCategories();
      showToast("Category added");
    } catch (error) {
      console.error("Category add error:", error);
      showToast(error instanceof Error ? error.message : "Unable to add category");
    } finally {
      setSavingCategory(false);
    }
  };

  const deleteCategory = async (category: Category) => {
    if (!window.confirm(`Delete "${category.name}" category?`)) return;

    const send = (deleteImages: boolean) =>
      fetch("/api/admin/gallery/categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id, deleteImages }),
      });

    try {
      let response = await send(false);
      let data = await response.json().catch(() => ({}));

      if (response.status === 409 && data.needsConfirm) {
        const ok = window.confirm(
          `"${category.name}" has ${data.imageCount} photo(s). Delete the category AND these photos permanently?`
        );
        if (!ok) return;
        response = await send(true);
        data = await response.json().catch(() => ({}));
      }

      if (!response.ok) throw new Error(data.error || `Delete failed (${response.status})`);

      if (activeCategory === category.name) setActiveCategory("All");
      await Promise.all([fetchCategories(), fetchGallery()]);
      showToast("Category deleted");
    } catch (error) {
      console.error("Category delete error:", error);
      showToast(error instanceof Error ? error.message : "Unable to delete category");
    }
  };

  /* FILTERING + STATS */

  const filteredImages = useMemo(() => {
    const q = search.toLowerCase().trim();
    return images.filter((image) => {
      const matchesCategory = activeCategory === "All" || image.category === activeCategory;
      const matchesSearch = (image.title || "").toLowerCase().includes(q) || image.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [images, activeCategory, search]);

  const stats = useMemo(
    () => ({
      total: images.length,
      security: images.filter((i) => i.category === "Event Security").length,
      events: images.filter((i) => i.category === "Other Events").length,
      team: images.filter((i) => i.category === "Our Team").length,
    }),
    [images]
  );

  /* BANNER (uses gallery photos from the main security-related categories) */

  const bannerImages = useMemo(() => {
    const pool = images.filter((i) =>
      ["Event Security", "VIP Protection", "Crowd Control", "Our Team"].includes(i.category)
    );
    const list = pool.length ? pool : images;
    return list.slice(0, 8);
  }, [images]);

  const [slide, setSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSlide((n) => n + 1), 3400);
    return () => clearInterval(timer);
  }, []);

  const heroPhotos = useMemo<GalleryImage[]>(
    () =>
      HERO_PHOTOS.length
        ? HERO_PHOTOS.map((url, i) => ({ id: -100 - i, title: "Salem Bouncers", category: "Event Security", url, date: "" }))
        : bannerImages.slice(0, 4),
    [bannerImages]
  );

  /* FILE HANDLING */

  const handleFiles = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter((file) => {
      if (!file.type.startsWith("image/")) {
        showToast("Please select a valid image file");
        return false;
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast("Each image must be smaller than 10MB");
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;
    setSelectedFiles((previous) => [...previous, ...validFiles]);
    setShowUpload(true);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) handleFiles(event.target.files);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) handleFiles(event.dataTransfer.files);
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((previous) => previous.filter((_, i) => i !== index));
  };

  /* UPLOAD */

  const uploadImages = async () => {
    if (!selectedFiles.length) {
      showToast("Please select images first");
      return;
    }

    setUploading(true);

    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append("file", file);
        if (uploadTitle.trim()) formData.append("title", uploadTitle.trim());
        formData.append("category", uploadCategory);

        const response = await fetch("/api/admin/gallery", { method: "POST", body: formData });
        if (!response.ok) throw new Error("Image upload failed");
      }

      setSelectedFiles([]);
      setUploadTitle("");
      setShowUpload(false);
      await fetchGallery();
      showToast("Images uploaded successfully");
    } catch (error) {
      console.error("Upload error:", error);
      showToast("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  /* EDIT PHOTO - title, category and optional image replacement */

  const openEdit = (image: GalleryImage) => {
    if (image.id < 1) {
      showToast("Sample photos cannot be edited. Upload this photo to edit it.");
      return;
    }
    setEditingImage(image);
    setEditTitle(image.title || "");
    setEditCategory(image.category);
    setEditFile(null);
  };

  const savePhotoEdit = async () => {
    if (!editingImage || savingEdit) return;
    if (!editCategory || !categories.some((item) => item.name === editCategory)) {
      showToast("Please select a valid category");
      return;
    }

    setSavingEdit(true);
    try {
      const formData = new FormData();
      formData.append("title", editTitle.trim());
      formData.append("category", editCategory);
      if (editFile) formData.append("file", editFile);

      const response = await fetch(`/api/admin/gallery/${editingImage.id}`, {
        method: "PATCH",
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Unable to update photo");

      setEditingImage(null);
      setEditFile(null);
      await fetchGallery();
      showToast("Photo updated. Customer Gallery will show the changes.");
    } catch (error) {
      console.error("Photo edit error:", error);
      showToast(error instanceof Error ? error.message : "Unable to update photo");
    } finally {
      setSavingEdit(false);
    }
  };

  /* DELETE */

  const closeDelete = () => {
    setShowDelete(false);
    setDeleteTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      const response = await fetch(`/api/admin/gallery/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");

      const deletedId = deleteTarget.id;
      setImages((previous) => previous.filter((image) => image.id !== deletedId));
      if (selectedImage?.id === deletedId) setSelectedImage(null);

      closeDelete();
      await fetchGallery();
      showToast("Image deleted successfully");
    } catch (error) {
      console.error("Delete error:", error);
      showToast("Unable to delete image");
    }
  };

  /* IMAGE VIEWER */

  const navigateViewer = (direction: number) => {
    if (!selectedImage || filteredImages.length === 0) return;
    const currentIndex = filteredImages.findIndex((image) => image.id === selectedImage.id);
    if (currentIndex === -1) return;
    const nextIndex = (currentIndex + direction + filteredImages.length) % filteredImages.length;
    setSelectedImage(filteredImages[nextIndex]);
  };

  useEffect(() => {
    if (!selectedImage) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedImage(null);
      if (event.key === "ArrowRight") navigateViewer(1);
      if (event.key === "ArrowLeft") navigateViewer(-1);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedImage, filteredImages]);

  const closeUpload = () => {
    if (uploading) return;
    setShowUpload(false);
    setSelectedFiles([]);
  };

  return (
    <main className={`${bodyFont.className} gallery-page`}>
      <style jsx global>{`
        :root {
          --gallery-yellow: #f4d64e;
          --gallery-text: #292d2b;
        }

        @property --gallery-angle {
          syntax: "<angle>";
          initial-value: 0deg;
          inherits: false;
        }

        * { box-sizing: border-box; }

        .gallery-page {
          position: relative;
          isolation: isolate;
          min-height: 100vh;
          padding: 30px;
          overflow: hidden;
          background:
            radial-gradient(circle at 5% 8%, rgba(244, 214, 78, .15), transparent 24%),
            radial-gradient(circle at 95% 32%, rgba(244, 214, 78, .10), transparent 25%),
            radial-gradient(circle at 50% 100%, rgba(208, 211, 203, .25), transparent 35%),
            #f1f2ef;
          color: var(--gallery-text);
        }

        /* moving aurora (stays inside the page, sidebar unaffected) */
        .gallery-page::before,
        .gallery-page::after {
          content: ""; position: absolute; z-index: -1; border-radius: 50%;
          filter: blur(70px); pointer-events: none;
        }
        .gallery-page::before { width: 520px; height: 520px; left: -160px; top: 10%; background: rgba(244, 214, 78, .35); animation: auroraA 18s ease-in-out infinite; }
        .gallery-page::after { width: 460px; height: 460px; right: -140px; bottom: 5%; background: rgba(150, 155, 150, .28); animation: auroraB 22s ease-in-out infinite; }

        .gallery-heading { font-family: ${headingFont.style.fontFamily}; }

        /* HERO */
        .gallery-hero {
          position: relative; display: grid; grid-template-columns: 1.15fr .85fr; align-items: center;
          min-height: 300px; padding: 42px; overflow: hidden; isolation: isolate;
          border: 1px solid #e8e7d9; border-radius: 30px;
          background: linear-gradient(115deg, #fff 0%, #fffdf4 50%, #fff6d2 100%);
        }
        .gallery-hero::before {
          content: ""; position: absolute; z-index: -1; width: 400px; height: 400px; right: 4%; top: -260px;
          border: 1px solid rgba(202, 174, 53, .3); border-radius: 50%;
          box-shadow: 0 0 0 25px rgba(244, 214, 78, .06), 0 0 0 55px rgba(244, 214, 78, .045), 0 0 0 90px rgba(244, 214, 78, .025);
        }
        .gallery-hero::after {
          content: ""; position: absolute; width: 240px; height: 240px; right: 28%; bottom: -190px;
          border-radius: 50%; background: rgba(244, 214, 78, .15); filter: blur(20px);
        }
        .gallery-hero-content { position: relative; z-index: 2; }
        .gallery-eyebrow {
          display: inline-flex; align-items: center; gap: 8px; padding: 9px 15px;
          border: 1px solid #f0e5a8; border-radius: 30px; background: #fff8d9;
          color: #806817; font-size: 10px; font-weight: 800; letter-spacing: 1.5px;
        }
        .gallery-eyebrow svg { animation: iconSparkle 3s ease-in-out infinite; }
        .gallery-hero h1 { margin: 20px 0 10px; font-size: clamp(35px, 4vw, 55px); font-weight: 700; letter-spacing: -2.7px; line-height: 1.08; }
        .gallery-hero h1 span {
          position: relative; display: inline-block;
          background: linear-gradient(90deg, #b99a1d, #f4d64e, #8d928e, #b99a1d); background-size: 300% 100%;
          -webkit-background-clip: text; background-clip: text; color: transparent;
          animation: textSheen 6s linear infinite;
        }
        .gallery-hero h1 span::after {
          content: ""; position: absolute; left: 0; right: 0; bottom: -5px; height: 5px; border-radius: 10px;
          background: var(--gallery-yellow); transform-origin: left; animation: underlineGrow 1s .7s both;
        }
        .gallery-hero p { max-width: 480px; margin: 17px 0 0; color: #777e79; font-size: 13px; line-height: 1.9; }

        /* HERO ART */
        .gallery-hero-art { position: relative; display: flex; justify-content: center; align-items: center; min-height: 220px; perspective: 900px; }
        .hero-orbit { position: absolute; width: 225px; height: 225px; border: 1px dashed rgba(183, 155, 35, .55); border-radius: 50%; }
        .hero-orbit::before, .hero-orbit::after {
          content: ""; position: absolute; width: 13px; height: 13px; border-radius: 50%;
          background: #e9cb45; box-shadow: 0 0 20px rgba(215, 183, 48, .6);
        }
        .hero-orbit::before { top: 25px; left: 25px; }
        .hero-orbit::after { bottom: 30px; right: 20px; }
        .hero-art-card {
          position: relative; z-index: 2; display: flex; align-items: center; justify-content: center;
          width: 190px; height: 150px; border: 8px solid white; border-radius: 25px;
          background: linear-gradient(135deg, #fae99c, #edce40);
          box-shadow: 0 25px 50px rgba(99, 83, 20, .18), inset 0 0 20px rgba(255, 255, 255, .4);
          transform: rotate(-8deg);
        }
        .hero-art-card::before, .hero-art-card::after {
          content: ""; position: absolute; inset: -8px; border-radius: 30px;
          border: 2px solid rgba(198, 165, 28, .55); pointer-events: none; animation: ripple 3.2s ease-out infinite;
        }
        .hero-art-card::after { animation-delay: 1.6s; }
        .hero-art-card svg { width: 65px; height: 65px; color: #78651d; stroke-width: 1.3; }
        .hero-floating-chip {
          position: absolute; z-index: 3; display: flex; align-items: center; gap: 8px; padding: 12px 15px;
          border: 1px solid #f0ead0; border-radius: 14px; background: rgba(255, 255, 255, .95);
          box-shadow: 0 12px 30px rgba(55, 52, 35, .1); color: #5e5b49; font-size: 10px; font-weight: 800;
          backdrop-filter: blur(12px);
        }
        .hero-floating-chip svg { color: #b89b25; }
        .hero-chip-one { right: 0; bottom: 12px; }
        .hero-chip-two { left: 0; top: 10px; }
        .hero-sparkle { position: absolute; color: #c5a51d; }
        .hero-sparkle-one { top: 18px; right: 24%; }
        .hero-sparkle-two { bottom: 20px; left: 19%; }

        /* STATS */
        .gallery-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 15px; margin: 25px 0 36px; }
        .gallery-stat {
          position: relative; overflow: hidden; min-height: 130px; padding: 20px;
          border: 1px solid #e8eae4; border-radius: 21px; background: linear-gradient(145deg, #fff, #fffefa);
          box-shadow: 0 5px 20px rgba(37, 43, 34, .025); transition: box-shadow .35s ease, border-color .35s ease;
        }
        .gallery-stat::before {
          content: ""; position: absolute; width: 110px; height: 110px; right: -35px; bottom: -45px;
          border-radius: 50%; background: #fff4bd; transition: transform .55s cubic-bezier(.2, .8, .2, 1);
        }
        .gallery-stat::after {
          content: ""; position: absolute; width: 55px; height: 55px; right: 20px; top: -35px;
          border-radius: 50%; background: rgba(244, 214, 78, .12); transition: transform .5s ease;
        }
        .gallery-stat:hover { border-color: #e8d77d; box-shadow: 0 16px 35px rgba(48, 49, 35, .08); }
        .gallery-stat:hover::before { transform: scale(1.8); }
        .gallery-stat:hover::after { transform: translateY(65px); }
        .gallery-stat-top { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; }
        .gallery-stat-label { color: #929994; font-size: 10px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
        .gallery-stat-icon {
          display: grid; place-items: center; width: 41px; height: 41px;
          border: 1px solid #f0e6b6; border-radius: 14px; background: #fff5ca; color: #8c751d;
        }
        .gallery-stat-number {
          position: relative; z-index: 1; display: block; margin-top: 10px;
          font-family: ${headingFont.style.fontFamily}; font-size: 32px; font-weight: 700; letter-spacing: -1px;
        }
        .gallery-stat-number::after {
          content: ""; display: block; width: 40%; height: 3px; margin-top: 10px; border-radius: 3px;
          background: linear-gradient(90deg, var(--gallery-yellow), #d6d8d3); animation: barGrow 3s ease-in-out infinite alternate;
        }

        /* TOOLBAR */
        .gallery-toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 22px; }
        .gallery-section-title h2 { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -.8px; }
        .gallery-section-title p { margin: 5px 0 0; color: #929994; font-size: 12px; }
        .gallery-actions { display: flex; align-items: center; gap: 11px; }
        .gallery-search {
          display: flex; align-items: center; gap: 9px; width: 250px; height: 46px; padding: 0 15px;
          border: 1px solid #e5e8e1; border-radius: 14px; background: #fff; color: #929994;
          transition: border .25s ease, box-shadow .25s ease;
        }
        .gallery-search:focus-within { border-color: #d8bc43; box-shadow: 0 0 0 4px rgba(244, 214, 78, .16); }
        .gallery-search input { width: 100%; border: 0; outline: none; background: transparent; color: #292d2b; font-size: 12px; }
        .gallery-search input::placeholder { color: #a5aaa6; }
        .gallery-upload-btn {
          position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          height: 46px; padding: 0 20px; border: 0; border-radius: 14px;
          background: linear-gradient(135deg, #f8e47e, #f0d044); color: #37331d; font-size: 12px; font-weight: 800; cursor: pointer;
          box-shadow: 0 5px 0 #d8b92e, 0 8px 18px rgba(198, 167, 39, .12); transition: box-shadow .25s ease;
        }
        .gallery-upload-btn:hover { box-shadow: 0 8px 0 #d8b92e, 0 14px 25px rgba(198, 167, 39, .23); }
        .gallery-upload-btn::after {
          content: ""; position: absolute; inset: 0; border-radius: 14px; pointer-events: none;
          border: 2px solid rgba(240, 208, 68, .85); animation: btnPulse 2.4s ease-out infinite;
        }

        /* CATEGORIES */
        .gallery-categories { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; margin-bottom: 27px; }
        .gallery-category {
          position: relative; isolation: isolate; padding: 11px 19px; overflow: hidden;
          border: 1px solid #e6e9e3; border-radius: 30px; background: rgba(255, 255, 255, .8);
          color: #7c837e; font-size: 11px; font-weight: 700; cursor: pointer;
          transition: color .25s ease, border-color .25s ease, box-shadow .25s ease;
        }
        .gallery-category:hover { border-color: #e5ce66; color: #8a741d; }
        .gallery-category.active { border-color: #e7ca48; color: #37331d; box-shadow: 0 5px 16px rgba(198, 167, 39, .17); }
        .gallery-category-indicator {
          position: absolute; z-index: -1; inset: 0; border-radius: 30px;
          background: linear-gradient(90deg, #fae98e, #f1d34c, #e9eae6, #fae98e); background-size: 300% 100%;
          animation: textSheen 5s linear infinite;
        }

        .gallery-category-wrap { position: relative; display: inline-flex; }
        .gallery-category-remove {
          position: absolute; z-index: 2; top: -6px; right: -4px; display: grid; place-items: center;
          width: 19px; height: 19px; padding: 0; border: 0; border-radius: 50%;
          background: #fff0ed; color: #c04b40; cursor: pointer;
        }
        .gallery-category-add { display: inline-flex; gap: 6px; }
        .gallery-category-add input {
          width: 150px; padding: 9px 14px; border: 1px solid #e6e9e3; border-radius: 30px;
          background: #fff; color: #292d2b; font-size: 11px;
        }
        .gallery-category-add input:focus { outline: 2px solid #d8bc43; }

        /* GRID + CARDS */
        .gallery-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: 260px; gap: 21px; perspective: 1400px; perspective-origin: center; }
        .gallery-card {
          --gallery-angle: 0deg; position: relative; min-width: 0; padding: 4px; overflow: visible;
          border: 1px solid transparent; border-radius: 25px;
          background:
            linear-gradient(#fff, #fff) padding-box,
            conic-gradient(from var(--gallery-angle), #b89417, #fff0a0, #e3bf32, #fff9d5, #c5a01e, #f9e78c, #b89417) border-box;
          box-shadow: 0 8px 25px rgba(37, 43, 34, .07), 0 0 0 1px rgba(217, 190, 65, .12);
          cursor: pointer; transform-style: preserve-3d; will-change: transform;
          animation: galleryBorderRotate 5s linear infinite; transition: box-shadow .4s ease;
        }
        .gallery-card:nth-child(2n) { animation-duration: 6s; border-radius: 35px 19px 35px 19px; }
        .gallery-card:nth-child(3n) { animation-duration: 7s; border-radius: 19px 35px 19px 35px; }
        .gallery-card:hover { box-shadow: 0 20px 45px rgba(38, 39, 26, .15), 0 0 18px rgba(244, 214, 78, .35), 0 0 35px rgba(244, 214, 78, .18); }
        .gallery-card-inner {
          position: relative; width: 100%; height: 100%; overflow: hidden; border-radius: 20px; background: #ddd;
          transform-style: preserve-3d; animation: cardFloat 6s ease-in-out infinite;
        }
        .gallery-card:nth-child(2n) .gallery-card-inner { animation-delay: -2s; }
        .gallery-card:nth-child(3n) .gallery-card-inner { animation-delay: -4s; }
        .gallery-card:hover .gallery-card-inner { animation-play-state: paused; }
        .gallery-card-1 .gallery-card-inner, .gallery-card-4 .gallery-card-inner { border-radius: 30px 15px 30px 15px; }
        .gallery-card-2 .gallery-card-inner, .gallery-card-5 .gallery-card-inner { border-radius: 15px 30px 15px 30px; }
        .gallery-card-inner::after {
          content: ""; position: absolute; z-index: 2; left: 0; right: 0; top: -35%; height: 35%; pointer-events: none;
          background: linear-gradient(180deg, transparent, rgba(255, 236, 140, .5), transparent);
          animation: scanBeam 5s ease-in-out infinite;
        }
        .gallery-card:nth-child(2n) .gallery-card-inner::after { animation-delay: 1.3s; }
        .gallery-card:nth-child(3n) .gallery-card-inner::after { animation-delay: 2.6s; }
        .gallery-card-image {
          display: block; width: 100%; height: 100%; object-fit: cover;
          transform: scale(1.02) translateZ(10px); will-change: transform;
          animation: panImage 12s ease-in-out infinite alternate;
        }
        .gallery-card-shine {
          position: absolute; z-index: 2; inset: -50%; pointer-events: none;
          background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, .05) 42%, rgba(255, 255, 255, .55) 49%, rgba(255, 255, 255, .08) 56%, transparent 65%);
          transform: translateX(-100%) rotate(15deg); transition: transform .9s cubic-bezier(.2, .7, .2, 1);
        }
        .gallery-card:hover .gallery-card-shine { transform: translateX(100%) rotate(15deg); }
        .gallery-card-glow {
          position: absolute; z-index: 1; inset: 0; pointer-events: none; opacity: 0; transition: opacity .4s ease;
          background: radial-gradient(circle at 50% 0%, rgba(255, 228, 102, .35), transparent 60%);
        }
        .gallery-card:hover .gallery-card-glow { opacity: 1; }
        .gc-spark {
          position: absolute; z-index: 4; bottom: -10px; width: 8px; height: 8px; background: #f4d64e;
          transform: rotate(45deg); opacity: 0; pointer-events: none;
          box-shadow: 0 0 10px rgba(244, 214, 78, .9); animation: sparkRise 4.5s ease-in infinite;
        }
        .gc-spark-1 { left: 18%; }
        .gc-spark-2 { left: 52%; width: 6px; height: 6px; background: #d6d8d3; animation-delay: 1.5s; }
        .gc-spark-3 { left: 82%; animation-delay: 3s; }
        .gallery-card-overlay {
          position: absolute; z-index: 3; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 17px;
          background: linear-gradient(180deg, rgba(15, 20, 15, .08) 0%, transparent 35%, rgba(15, 20, 15, .12) 50%, rgba(15, 20, 15, .85) 100%);
          transform: translateZ(20px);
        }
        .gallery-card-top { display: flex; justify-content: space-between; align-items: center; }
        .gallery-card-tag {
          display: inline-flex; align-items: center; gap: 7px; padding: 8px 12px;
          border: 1px solid rgba(255, 255, 255, .7); border-radius: 30px; background: rgba(255, 255, 255, .92);
          color: #665718; font-size: 10px; font-weight: 800; backdrop-filter: blur(12px); box-shadow: 0 4px 15px rgba(0, 0, 0, .08);
        }
        .gallery-tag-dot { width: 6px; height: 6px; border-radius: 50%; background: #d2b32e; box-shadow: 0 0 7px rgba(210, 179, 46, .8); animation: dotPulse 2s ease-in-out infinite; }
        .gallery-card-eye {
          display: grid; place-items: center; width: 37px; height: 37px;
          border: 1px solid rgba(255, 255, 255, .5); border-radius: 50%; background: rgba(255, 255, 255, .92); color: #353a34;
          opacity: 0; transform: translateY(10px) scale(.8); transition: opacity .3s ease, transform .3s ease;
        }
        .gallery-card:hover .gallery-card-eye { opacity: 1; transform: translateY(0) scale(1); }
        .gallery-card-bottom { display: flex; justify-content: flex-end; align-items: flex-end; gap: 10px; }
        .gallery-card-bottom-actions { width: 100%; }
        .gallery-card-info { min-width: 0; }
        .gallery-card-number { display: block; margin-bottom: 6px; color: #f5df7b; font-family: ${headingFont.style.fontFamily}; font-size: 10px; font-weight: 700; letter-spacing: 2px; }
        .gallery-card-bottom h3 { margin: 0; color: white; font-size: 15px; font-weight: 800; line-height: 1.4; text-shadow: 0 2px 10px rgba(0, 0, 0, .25); }
        .gallery-card-bottom p { margin: 5px 0 0; color: rgba(255, 255, 255, .76); font-size: 10px; }
        .gallery-card-delete {
          flex-shrink: 0; display: grid; place-items: center; width: 37px; height: 37px;
          border: 1px solid rgba(255, 255, 255, .7); border-radius: 13px; background: rgba(255, 255, 255, .96);
          color: #c04b40; cursor: pointer; box-shadow: 0 4px 12px rgba(0, 0, 0, .1);
        }
        .gallery-card-delete:hover { background: #fff0ed; }

        /* EMPTY + LOADING */
        .gallery-empty, .gallery-loading {
          grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center;
          min-height: 300px; padding: 30px; border: 1px dashed #d8dcd5; border-radius: 24px;
          background: rgba(255, 255, 255, .85); text-align: center;
        }
        .gallery-empty-icon { display: grid; place-items: center; width: 68px; height: 68px; border: 1px solid #f0e6b6; border-radius: 22px; background: #fff4c6; color: #8b741b; }
        .gallery-empty h3 { margin: 15px 0 5px; font-size: 18px; }
        .gallery-empty p { margin: 0; color: #929994; font-size: 12px; }
        .gallery-loading { flex-direction: row; gap: 10px; color: #8b8f89; font-size: 13px; }
        .animate-spin { animation: spin 1s linear infinite; }

        /* MODALS */
        .gallery-modal-backdrop {
          position: fixed; z-index: 1000; inset: 0; display: flex; align-items: center; justify-content: center;
          padding: 20px; background: rgba(241, 242, 239, .72); backdrop-filter: blur(12px);
        }
        .gallery-modal {
          width: min(520px, 100%); max-height: 90vh; overflow-y: auto; padding: 26px;
          border: 1px solid rgba(255, 255, 255, .8); border-radius: 26px;
          background: linear-gradient(145deg, #fff, #fffefa); box-shadow: 0 25px 80px rgba(70, 70, 40, .2);
        }
        .gallery-modal-header { display: flex; justify-content: space-between; align-items: center; gap: 15px; margin-bottom: 20px; }
        .gallery-modal-header h2 { margin: 0; font-size: 22px; font-weight: 700; }
        .gallery-modal-header p { margin: 5px 0 0; color: #909690; font-size: 12px; }
        .gallery-close {
          display: grid; place-items: center; width: 38px; height: 38px; border: 0; border-radius: 12px;
          background: #f2f3ef; color: #555b55; cursor: pointer; transition: transform .25s ease, background .25s ease;
        }
        .gallery-close:hover { transform: rotate(90deg); background: #fff2bf; }
        .gallery-dropzone {
          display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 185px; padding: 20px;
          border: 1.5px dashed #d8c65f; border-radius: 20px; background: linear-gradient(135deg, #fffdf3, #fff8d9);
          text-align: center; cursor: pointer; transition: background .25s ease, transform .25s ease;
        }
        .gallery-dropzone.dragging { transform: scale(1.02); background: #fff5c8; }
        .gallery-drop-icon { display: grid; place-items: center; width: 55px; height: 55px; border: 1px solid #ebd879; border-radius: 18px; background: #f8e99e; color: #78631c; }
        .gallery-dropzone h3 { margin: 13px 0 5px; font-size: 14px; font-weight: 800; }
        .gallery-dropzone p { margin: 0; color: #999e98; font-size: 11px; }
        .gallery-field { display: block; margin-top: 18px; }
        .gallery-field span { display: block; margin-bottom: 8px; color: #555d56; font-size: 11px; font-weight: 800; }
        .gallery-field input, .gallery-field select {
          width: 100%; height: 45px; padding: 0 13px; outline: none; border: 1px solid #e5e8e2; border-radius: 12px;
          background: #fafbf9; color: #343934; font-size: 12px; transition: border .2s ease, box-shadow .2s ease;
        }
        .gallery-field input:focus, .gallery-field select:focus { border-color: #d7bb42; box-shadow: 0 0 0 3px rgba(244, 214, 78, .16); }
        .gallery-selected-files { display: grid; gap: 8px; margin-top: 15px; }
        .gallery-file-row {
          display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px;
          border: 1px solid #eceee8; border-radius: 12px; background: #f7f8f5; font-size: 11px;
        }
        .gallery-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .gallery-file-row button {
          display: grid; place-items: center; flex-shrink: 0; width: 27px; height: 27px;
          border: 0; border-radius: 8px; background: #fff0ed; color: #c04b40; cursor: pointer;
        }
        .gallery-modal-footer { display: flex; justify-content: flex-end; gap: 9px; margin-top: 23px; }
        .gallery-secondary-btn, .gallery-primary-btn {
          min-height: 43px; padding: 0 18px; border: 0; border-radius: 12px; font-size: 11px; font-weight: 800;
          cursor: pointer; transition: transform .2s ease;
        }
        .gallery-secondary-btn { background: #f0f2ed; color: #626a62; }
        .gallery-primary-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          background: linear-gradient(135deg, #f8e47e, #f0d044); color: #39341d; box-shadow: 0 4px 12px rgba(198, 167, 39, .15);
        }
        .gallery-primary-btn:hover, .gallery-secondary-btn:hover { transform: translateY(-2px); }
        .gallery-primary-btn:disabled { opacity: .6; cursor: not-allowed; transform: none; }
        .gallery-delete-content { padding: 15px 5px 5px; text-align: center; }
        .gallery-delete-icon {
          display: grid; place-items: center; width: 68px; height: 68px; margin: 0 auto 15px;
          border: 1px solid #f1d6d1; border-radius: 22px; background: #fff0ed; color: #c34d43;
        }
        .gallery-delete-content h3 { margin: 0; font-size: 19px; }
        .gallery-delete-content p { max-width: 300px; margin: 8px auto 0; color: #8c938d; font-size: 12px; line-height: 1.7; }

        /* IMAGE VIEWER (light) */
        .gallery-viewer {
          position: fixed; z-index: 1100; inset: 0; display: flex; align-items: center; justify-content: center;
          padding: 35px; background: rgba(241, 242, 239, .93); backdrop-filter: blur(15px);
        }
        .gallery-viewer::before {
          content: ""; position: absolute; width: 65vw; height: 65vw; max-width: 650px; max-height: 650px;
          border: 1px solid rgba(198, 165, 28, .3); border-radius: 50%; pointer-events: none;
          box-shadow: 0 0 0 30px rgba(244, 214, 78, .1), 0 0 0 65px rgba(141, 146, 142, .08);
          animation: spin 40s linear infinite;
        }
        .gallery-viewer-image-wrap { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; max-width: 100%; max-height: 100%; }
        .gallery-viewer-image {
          display: block; max-width: min(1100px, 85vw); max-height: 76vh; object-fit: contain;
          border: 4px solid #fff; border-radius: 15px;
          box-shadow: 0 25px 70px rgba(90, 80, 20, .25), 0 0 35px rgba(244, 214, 78, .3);
        }
        .gallery-viewer-caption { margin-top: 17px; color: #2c302d; text-align: center; }
        .gallery-viewer-caption h3 { margin: 0; font-size: 17px; }
        .gallery-viewer-caption p { margin: 5px 0 0; color: #858b88; font-size: 11px; }
        .gallery-viewer-close, .gallery-viewer-nav {
          position: absolute; z-index: 2; display: grid; place-items: center; border: 1px solid #e6e0b8; border-radius: 50%;
          background: rgba(255, 255, 255, .92); color: #3a3d36; cursor: pointer; box-shadow: 0 8px 20px rgba(70, 70, 40, .12);
          transition: background .2s ease;
        }
        .gallery-viewer-close:hover, .gallery-viewer-nav:hover { background: #fae98e; }
        .gallery-viewer-close { top: 25px; right: 25px; width: 44px; height: 44px; }
        .gallery-viewer-nav { top: 50%; width: 47px; height: 47px; transform: translateY(-50%); }
        .gallery-viewer-prev { left: 25px; }
        .gallery-viewer-next { right: 25px; }

        /* TOAST */
        .gallery-toast {
          position: fixed; z-index: 1500; right: 25px; bottom: 25px; display: flex; align-items: center; gap: 10px;
          padding: 15px 20px; border: 1px solid #eee6bd; border-radius: 15px; background: #fff; color: #454a40;
          box-shadow: 0 12px 35px rgba(30, 35, 25, .12); font-size: 12px; font-weight: 700;
        }
        .gallery-toast svg { color: #a58a20; }

        /* SECURITY BANNERS */
        .hero-stack { position: relative; z-index: 2; width: 200px; height: 255px; transform-style: preserve-3d; }
        .hero-stack::before, .hero-stack::after {
          content: ""; position: absolute; inset: -10px; border-radius: 32px; pointer-events: none;
          border: 2px solid rgba(198, 165, 28, .5); animation: ripple 3.4s ease-out infinite;
        }
        .hero-stack::after { animation-delay: 1.7s; }
        .hero-photo {
          position: absolute; inset: 0; overflow: hidden; border: 6px solid #fff; border-radius: 26px; background: #ddd;
          box-shadow: 0 26px 50px rgba(99, 83, 20, .25), 0 0 0 1px rgba(198, 165, 28, .25);
        }
        .hero-photo img { display: block; width: 100%; height: 100%; object-fit: cover; animation: panImage 9s ease-in-out infinite alternate; }
        .hero-photo::after {
          content: ""; position: absolute; inset: -40%; pointer-events: none;
          background: linear-gradient(115deg, transparent 42%, rgba(255, 255, 255, .55) 50%, transparent 58%);
          transform: translateX(-100%) rotate(12deg); animation: bannerSweep 5s ease-in-out infinite;
        }
        .hero-photo span {
          position: absolute; left: 10px; bottom: 10px; padding: 5px 10px; border-radius: 20px; z-index: 2;
          background: rgba(255, 255, 255, .93); color: #665718; font-size: 10px; font-weight: 800;
        }

        .sb-services { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 15px; margin: 0 0 38px; }
        .sb-card {
          position: relative; display: flex; align-items: center; gap: 18px; overflow: hidden; padding: 22px;
          border: 1px solid #e8eae4; border-radius: 22px; background: linear-gradient(145deg, #fff, #fffbe6);
          box-shadow: 0 6px 22px rgba(37, 43, 34, .04); transition: border-color .3s ease, box-shadow .3s ease;
        }
        .sb-card::before {
          content: ""; position: absolute; left: 0; top: 18%; bottom: 18%; width: 5px; border-radius: 0 6px 6px 0;
          background: linear-gradient(180deg, #f4d64e, #d6d8d3);
        }
        .sb-card:hover { border-color: #e8d77d; box-shadow: 0 18px 38px rgba(48, 49, 35, .1); }
        .sb-card-shine {
          position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(115deg, transparent 35%, rgba(255, 240, 160, .55) 50%, transparent 65%);
          transform: translateX(-120%); animation: cardSweep 6s ease-in-out infinite;
        }
        .sb-card:nth-child(2) .sb-card-shine { animation-delay: 2s; }
        .sb-card:nth-child(3) .sb-card-shine { animation-delay: 4s; }
        .sb-icon {
          position: relative; z-index: 1; flex-shrink: 0; display: grid; place-items: center; width: 58px; height: 58px;
          border: 1px solid #f0e6b6; border-radius: 19px; background: #fff3b8; color: #7d6718;
        }
        .sb-icon::before, .sb-icon::after {
          content: ""; position: absolute; inset: 0; border-radius: 19px; border: 2px solid rgba(198, 165, 28, .55);
          animation: iconPing 2.6s ease-out infinite;
        }
        .sb-icon::after { animation-delay: 1.3s; }
        .sb-ico-a svg { animation: shieldBeat 2.4s ease-in-out infinite; }
        .sb-ico-b svg { animation: crownBob 3s ease-in-out infinite; }
        .sb-ico-c svg { animation: crowdPulse 2.8s ease-in-out infinite; }
        .sb-card-text { position: relative; z-index: 1; min-width: 0; }
        .sb-card-text h3 { margin: 0; font-size: 17px; font-weight: 700; letter-spacing: -.3px; }
        .sb-card-text p { margin: 6px 0 0; color: #7d847f; font-size: 12px; line-height: 1.7; }

        /* KEYFRAMES */
        @keyframes bannerSweep { 0%, 55% { transform: translateX(-100%) rotate(12deg); } 90%, 100% { transform: translateX(100%) rotate(12deg); } }
        @keyframes marquee { to { transform: translateX(-50%); } }
        @keyframes cardSweep { 0%, 55% { transform: translateX(-120%); } 85%, 100% { transform: translateX(120%); } }
        @keyframes iconPing { 0% { transform: scale(1); opacity: .8; } 100% { transform: scale(1.7); opacity: 0; } }
        @keyframes shieldBeat { 0%, 100% { transform: scale(1); } 15% { transform: scale(1.22); } 30% { transform: scale(1); } 45% { transform: scale(1.14); } }
        @keyframes crownBob { 0%, 100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-5px) rotate(6deg); } }
        @keyframes crowdPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.18); } }
        @keyframes galleryBorderRotate { to { --gallery-angle: 360deg; } }
        @keyframes underlineGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes iconSparkle { 0%, 100% { transform: rotate(0deg) scale(1); } 50% { transform: rotate(18deg) scale(1.2); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes auroraA { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(90px, 60px) scale(1.25); } }
        @keyframes auroraB { 0%, 100% { transform: translate(0, 0) scale(1.1); } 50% { transform: translate(-80px, -60px) scale(.9); } }
        @keyframes textSheen { to { background-position: 300% 0; } }
        @keyframes ripple { 0% { transform: scale(1); opacity: .8; } 100% { transform: scale(1.55); opacity: 0; } }
        @keyframes barGrow { from { width: 25%; } to { width: 85%; } }
        @keyframes btnPulse { 0% { transform: scale(1); opacity: .9; } 100% { transform: scale(1.22, 1.5); opacity: 0; } }
        @keyframes cardFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes scanBeam { 0% { top: -35%; opacity: 0; } 15% { opacity: 1; } 60%, 100% { top: 110%; opacity: 0; } }
        @keyframes panImage { from { object-position: 30% 40%; } to { object-position: 70% 60%; } }
        @keyframes dotPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.7); } }
        @keyframes sparkRise { 0% { transform: translateY(0) rotate(45deg); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(-230px) rotate(225deg); opacity: 0; } }

        /* RESPONSIVE */
        @media (max-width: 760px) {
          .sb-services { grid-template-columns: 1fr; }
          .gallery-page { padding: 18px; }
          .gallery-hero { grid-template-columns: 1fr; padding: 28px; }
          .gallery-hero-art { min-height: 190px; margin-top: 15px; }
          .gallery-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .gallery-toolbar { align-items: flex-start; flex-direction: column; }
          .gallery-actions { width: 100%; }
          .gallery-search { flex: 1; width: auto; }
        }
        @media (max-width: 480px) {
          .gallery-page { padding: 13px; }
          .gallery-hero { padding: 22px; border-radius: 22px; }
          .gallery-hero h1 { font-size: 36px; }
          .gallery-stats { gap: 9px; }
          .gallery-stat { padding: 14px; min-height: 105px; }
          .gallery-stat-number { font-size: 25px; }
          .gallery-upload-btn { padding: 0 12px; }
          .gallery-category { padding: 9px 13px; }
          .gallery-viewer { padding: 15px; }
          .gallery-viewer-image { max-width: 94vw; max-height: 70vh; }
          .gallery-viewer-prev { left: 8px; }
          .gallery-viewer-next { right: 8px; }
          .gallery-viewer-nav { width: 37px; height: 37px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .gallery-page *, .gallery-page *::before, .gallery-page *::after {
            animation-duration: .01ms !important; transition-duration: .01ms !important;
          }
        }

        /* DEVICE-ADAPTIVE LAYOUT: admin gallery */
        .gallery-page { width: 100%; min-width: 0; padding: clamp(12px, 2.2vw, 30px); font-size: clamp(13px, .9vw, 16px); }
        .gallery-page img, .gallery-page video { max-width: 100%; }
        .gallery-page :is(.gallery-hero,.gallery-stat,.gallery-card,.gallery-toolbar,.gallery-panel,.gallery-section,.gallery-modal,.gallery-upload-panel) { min-width: 0; }
        .gallery-page :is(input,select,textarea,button) { max-width: 100%; }
        .gallery-page :is(h1,h2,h3,p,span,label) { overflow-wrap: anywhere; }
        .gallery-page .gallery-hero h1 { font-size: clamp(28px, 4.1vw, 55px); letter-spacing: clamp(-2.7px, -.18vw, -1px); }
        .gallery-page .gallery-stats { grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr)); }
        .gallery-page .gallery-hero { gap: clamp(14px, 2.5vw, 36px); padding: clamp(18px, 3vw, 42px); }
        .gallery-page .gallery-viewer { padding: clamp(8px, 2vw, 28px); }
        /* Keep the preview clear of the fixed admin header without resizing the photo. */
        .gallery-page .gallery-viewer-image-wrap { transform: translateY(28px); }
        .gallery-page .gallery-viewer-close { top: 82px; right: 25px; }
        .gallery-page .gallery-viewer-image { max-width: min(88vw, 1100px); max-height: 78dvh; }

        /* ===== FIXED, EQUAL-SIZE GALLERY CARDS =====
           auto-fill (not auto-fit) keeps every column the same width even when
           there is only 1 photo, so a single photo never stretches full width.
           aspect-ratio makes every card the same shape. */
        .gallery-page .gallery-grid {
          grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
          grid-auto-rows: auto;
          align-items: start;
          justify-content: start;
        }
        .gallery-page .gallery-card {
          aspect-ratio: 1 / 1;   /* square. Other options: 4 / 3 or 3 / 4 */
          height: auto;
          min-height: 0;
        }
        .gallery-page .gallery-card-inner {
          position: absolute;
          inset: 4px;
          width: auto;
          height: auto;
        }
        /* loading / empty message still spans the full row */
        .gallery-page .gallery-empty,
        .gallery-page .gallery-loading { grid-column: 1 / -1; aspect-ratio: auto; }

        @media (max-width: 900px) {
          .gallery-page .gallery-hero { grid-template-columns: minmax(0,1fr); }
          .gallery-page .gallery-hero-art { min-height: clamp(150px, 28vw, 230px); }
          .gallery-page .gallery-toolbar { flex-wrap: wrap; }
          .gallery-page .gallery-actions { display:flex; flex-wrap:wrap; gap:8px; }
          .gallery-page .gallery-search { min-width: min(100%, 220px); }
        }
        @media (max-width: 640px) {
          .gallery-page { padding: 12px; }
          .gallery-page .gallery-hero { border-radius: 20px; padding: 19px; }
          .gallery-page .gallery-hero h1 { font-size: clamp(27px, 8vw, 38px); line-height: 1.12; }
          .gallery-page .gallery-grid { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; }
          .gallery-page .gallery-stats { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 9px; }
          .gallery-page .gallery-stat { padding: 12px; min-height: 90px; }
          .gallery-page .gallery-stat-number { font-size: clamp(20px, 6vw, 27px); }
          .gallery-page .gallery-toolbar { gap: 10px; }
          .gallery-page .gallery-actions { width:100%; }
          .gallery-page .gallery-search { flex:1 1 100%; width:100%; }
          .gallery-page .gallery-viewer { padding: 8px; }
          .gallery-page .gallery-viewer-image-wrap { transform: translateY(22px); }
          .gallery-page .gallery-viewer-close { top: 76px; right: 12px; }
          .gallery-page .gallery-viewer-image { max-width: 96vw; max-height: 68dvh; }
          .gallery-page .gallery-viewer-nav { width: 36px; height: 36px; }
        }
        @media (max-width: 380px) {
          .gallery-page .gallery-grid { grid-template-columns: minmax(0,1fr); gap: 14px; }
          .gallery-page .gallery-eyebrow { font-size: 9px; padding: 7px 10px; }
          .gallery-page .gallery-upload-btn { width:100%; justify-content:center; }
        }
        @media (min-width: 1500px) {
          .gallery-page { padding: clamp(30px, 2.2vw, 48px); }
        }
      `}</style>

      {/* HERO */}

      <motion.section
        className="gallery-hero"
        initial={{ opacity: 0, y: 35 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <div className="gallery-hero-content">
          <motion.div className="gallery-eyebrow" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>
            <Sparkles size={13} />
            SALEM BOUNCERS
          </motion.div>

          <motion.h1 className="gallery-heading" initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.7 }}>
            Moments That
            <br />
            Define <span>Our Team.</span>
          </motion.h1>

          <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }}>
            A collection of our security operations, professional teams, corporate events and memorable moments.
          </motion.p>
        </div>

        <div className="gallery-hero-art">
          <motion.div className="hero-orbit" animate={{ rotate: 360 }} transition={{ duration: 35, repeat: Infinity, ease: "linear" }} />

          <motion.div className="hero-stack" animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
            {heroPhotos.map((photo, i) => {
              const n = heroPhotos.length;
              const off = (((i - slide) % n) + n) % n;
              const pose =
                off === 0 ? { x: 0, y: 0, rotate: -3, scale: 1, opacity: 1 }
                : off === 1 ? { x: 96, y: -10, rotate: 9, scale: 0.86, opacity: 0.95 }
                : off === n - 1 ? { x: -96, y: -6, rotate: -10, scale: 0.86, opacity: 0.95 }
                : { x: 0, y: 24, rotate: 0, scale: 0.7, opacity: 0 };
              return (
                <motion.div
                  key={photo.id}
                  className="hero-photo"
                  style={{ zIndex: 10 - off }}
                  animate={pose}
                  transition={{ type: "spring", stiffness: 90, damping: 16 }}
                >
                  <img src={photo.url} alt={photo.title} />
                  <span>Salem Bouncers</span>
                </motion.div>
              );
            })}
          </motion.div>

          <motion.div className="hero-floating-chip hero-chip-one" animate={{ y: [0, -9, 0] }} transition={{ duration: 4, repeat: Infinity }}>
            <ShieldCheck size={17} />
            Professional Moments
          </motion.div>

          <motion.div className="hero-floating-chip hero-chip-two" animate={{ y: [0, 8, 0] }} transition={{ duration: 4.5, repeat: Infinity }}>
            <ImageIcon size={16} />
            Our Memories
          </motion.div>

          <motion.div
            className="hero-sparkle hero-sparkle-one"
            animate={{ rotate: [0, 90, 180, 270, 360], scale: [0.7, 1.2, 0.7] }}
            transition={{ duration: 5, repeat: Infinity }}
          >
            <Sparkles size={25} />
          </motion.div>

          <motion.div
            className="hero-sparkle hero-sparkle-two"
            animate={{ rotate: [0, -90, -180, -270, -360], scale: [1, 0.6, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
          >
            <Sparkles size={19} />
          </motion.div>
        </div>
      </motion.section>

      {/* STATISTICS */}

      <motion.section className="gallery-stats" variants={containerVariants} initial="hidden" animate="visible">
        {[
          { label: "Total Photos", value: stats.total, icon: <ImageIcon size={18} /> },
          { label: "Security", value: stats.security, icon: <ShieldCheck size={18} /> },
          { label: "Events", value: stats.events, icon: <Camera size={18} /> },
          { label: "Our Team", value: stats.team, icon: <Users size={18} /> },
        ].map((stat, index) => (
          <motion.div
            className="gallery-stat"
            key={stat.label}
            variants={cardVariants}
            whileHover={{ y: -7, scale: 1.025 }}
            transition={{ type: "spring", stiffness: 250, damping: 18 }}
          >
            <div className="gallery-stat-top">
              <span className="gallery-stat-label">{stat.label}</span>
              <motion.span
                className="gallery-stat-icon"
                animate={{ rotate: [0, 7, -7, 0] }}
                transition={{ duration: 5, repeat: Infinity, delay: index * 0.3 }}
              >
                {stat.icon}
              </motion.span>
            </div>

            <span className="gallery-stat-number">
              <AnimatedNumber value={stat.value} />
            </span>
          </motion.div>
        ))}
      </motion.section>

      <motion.section
        className="sb-services"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
      >
        {SERVICES.map((service) => (
          <motion.div className="sb-card" key={service.title} variants={cardVariants} whileHover={{ y: -8 }}>
            <span className={`sb-icon ${service.cls}`}>{service.icon}</span>
            <div className="sb-card-text">
              <h3 className="gallery-heading">{service.title}</h3>
              <p>{service.text}</p>
            </div>
            <span className="sb-card-shine" />
          </motion.div>
        ))}
      </motion.section>

      {/* TOOLBAR */}

      <motion.section
        className="gallery-toolbar"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
      >
        <div className="gallery-section-title">
          <h2 className="gallery-heading">Explore Gallery</h2>
          <p>Discover our latest photos and activities</p>
        </div>

        <div className="gallery-actions">
          <div className="gallery-search">
            <Search size={16} />
            <input type="text" placeholder="Search photos..." value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>

          <motion.button className="gallery-upload-btn" onClick={() => setShowUpload(true)} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
            <Plus size={17} />
            Add Photos
          </motion.button>
        </div>
      </motion.section>

      {/* CATEGORY FILTERS */}

      <motion.div className="gallery-categories" initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
        {[{ id: "all", name: "All" }, ...categories].map((category) => (
          <span key={category.id} className="gallery-category-wrap">
            <motion.button
              onClick={() => setActiveCategory(category.name)}
              className={`gallery-category ${activeCategory === category.name ? "active" : ""}`}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.94 }}
            >
              {activeCategory === category.name && (
                <motion.span
                  className="gallery-category-indicator"
                  layoutId="gallery-category-active"
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                />
              )}
              <span>{category.name}</span>
            </motion.button>
            {category.id !== "all" && (
              <button
                type="button"
                className="gallery-category-remove"
                onClick={() => deleteCategory(category)}
                aria-label={`Delete ${category.name} category`}
              >
                <X size={11} />
              </button>
            )}
          </span>
        ))}

        <span className="gallery-category-add">
          <input
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") addCategory();
            }}
            placeholder="New category"
            aria-label="New category name"
          />
          <button
            type="button"
            className="gallery-category"
            onClick={addCategory}
            disabled={savingCategory || !newCategory.trim()}
          >
            {savingCategory ? "Adding..." : "+ Add"}
          </button>
        </span>
      </motion.div>

      {/* IMAGE GALLERY */}

      <motion.section className="gallery-grid" variants={containerVariants} initial="hidden" animate="visible">
        {loading ? (
          <div className="gallery-loading">
            <Loader2 size={20} className="animate-spin" />
            Loading gallery...
          </div>
        ) : filteredImages.length === 0 ? (
          <motion.div className="gallery-empty" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="gallery-empty-icon">
              <LayoutGrid size={28} />
            </div>
            <h3>No photos found</h3>
            <p>Try another category or upload some new photos.</p>
          </motion.div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredImages.map((image, index) => (
              <GalleryCard
                key={image.id}
                image={image}
                index={index}
                onOpen={() => setSelectedImage(image)}
                onEdit={(event) => {
                  event.stopPropagation();
                  openEdit(image);
                }}
                onDelete={(event) => {
                  event.stopPropagation();
                  setDeleteTarget(image);
                  setShowDelete(true);
                }}
              />
            ))}
          </AnimatePresence>
        )}
      </motion.section>

      {/* UPLOAD MODAL */}

      <AnimatePresence>
        {showUpload && (
          <motion.div className="gallery-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeUpload}>
            <motion.div
              className="gallery-modal"
              initial={{ opacity: 0, y: 35, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 25, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 240, damping: 23 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="gallery-modal-header">
                <div>
                  <h2>Upload Photos</h2>
                  <p>Add new moments to your gallery.</p>
                </div>
                <button className="gallery-close" onClick={closeUpload} aria-label="Close upload">
                  <X size={18} />
                </button>
              </div>

              <motion.div
                className={`gallery-dropzone ${isDragging ? "dragging" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                animate={isDragging ? { scale: 1.025, borderColor: "#b99a1e" } : { scale: 1, borderColor: "#d8c65f" }}
              >
                <motion.div className="gallery-drop-icon" animate={{ y: [0, -7, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                  <CloudUpload size={26} />
                </motion.div>

                <h3>Drop your images here</h3>
                <p>Or click to browse files · Maximum 10MB per image</p>

                <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={handleFileChange} />
              </motion.div>

              <div className="gallery-selected-files">
                <AnimatePresence>
                  {selectedFiles.map((file, index) => (
                    <motion.div
                      className="gallery-file-row"
                      key={`${file.name}-${index}`}
                      initial={{ opacity: 0, x: -15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                    >
                      <span className="gallery-file-name">Photo selected</span>
                      <button onClick={() => removeSelectedFile(index)} aria-label="Remove selected file">
                        <X size={14} />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              <label className="gallery-field">
                <span>Photo Title</span>
                <input value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} placeholder="Enter photo title" />
              </label>

              <label className="gallery-field">
                <span>Category</span>
                <select value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value)}>
                  {categories.map((category) => (
                    <option key={category.id} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="gallery-modal-footer">
                <button className="gallery-secondary-btn" onClick={closeUpload} disabled={uploading}>
                  Cancel
                </button>

                <motion.button
                  className="gallery-primary-btn"
                  onClick={uploadImages}
                  disabled={uploading || selectedFiles.length === 0 || !uploadCategory}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                >
                  {uploading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload size={15} />
                      Upload {selectedFiles.length || ""}
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EDIT PHOTO MODAL */}
      <AnimatePresence>
        {editingImage && (
          <motion.div
            className="gallery-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !savingEdit && setEditingImage(null)}
          >
            <motion.div
              className="gallery-modal"
              initial={{ opacity: 0, y: 30, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 240, damping: 23 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="gallery-modal-header">
                <div>
                  <h2>Edit Photo</h2>
                  <p>Changes will be visible in the Customer Gallery too.</p>
                </div>
                <button className="gallery-close" onClick={() => setEditingImage(null)} disabled={savingEdit} aria-label="Close edit">
                  <X size={18} />
                </button>
              </div>

              <div style={{ display: "grid", gap: 16 }}>
                <img
                  src={editingImage.url}
                  alt={editTitle || "Photo preview"}
                  style={{ width: "100%", height: 190, objectFit: "cover", borderRadius: 16, background: "#eee" }}
                />
                <label className="gallery-field">
                  <span>Photo Title</span>
                  <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} placeholder="Enter photo title" maxLength={120} />
                </label>
                <label className="gallery-field">
                  <span>Category</span>
                  <select value={editCategory} onChange={(event) => setEditCategory(event.target.value)}>
                    {categories.map((category) => (
                      <option key={category.id} value={category.name}>{category.name}</option>
                    ))}
                  </select>
                </label>
                <div className="gallery-field">
                  <span>Replace Photo (optional · max 10MB)</span>
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      if (file && (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024)) {
                        showToast("Choose an image below 10MB");
                        event.target.value = "";
                        return;
                      }
                      setEditFile(file);
                    }}
                  />
                  {editFile && <small>{editFile.name}</small>}
                </div>
              </div>

              <div className="gallery-modal-footer">
                <button className="gallery-secondary-btn" onClick={() => setEditingImage(null)} disabled={savingEdit}>Cancel</button>
                <motion.button
                  className="gallery-primary-btn"
                  onClick={savePhotoEdit}
                  disabled={savingEdit || !editCategory}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                >
                  {savingEdit ? <><Loader2 size={15} className="animate-spin" /> Saving...</> : <><Check size={15} /> Save Changes</>}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION */}

      <AnimatePresence>
        {showDelete && deleteTarget && (
          <motion.div className="gallery-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDelete}>
            <motion.div
              className="gallery-modal"
              style={{ maxWidth: 390 }}
              initial={{ opacity: 0, scale: 0.85, y: 25 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="gallery-modal-header">
                <div>
                  <h2>Delete Photo</h2>
                  <p>Confirm this action.</p>
                </div>
                <button className="gallery-close" onClick={closeDelete} aria-label="Close delete dialog">
                  <X size={18} />
                </button>
              </div>

              <div className="gallery-delete-content">
                <motion.div className="gallery-delete-icon" animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 1.5, repeat: Infinity }}>
                  <Trash2 size={27} />
                </motion.div>

                <h3>Are you sure?</h3>
                <p>
                  You are about to delete &ldquo;{deleteTarget.title}&rdquo;. This action cannot be undone.
                </p>
              </div>

              <div className="gallery-modal-footer">
                <button className="gallery-secondary-btn" onClick={closeDelete}>
                  Cancel
                </button>

                <motion.button
                  className="gallery-primary-btn"
                  style={{ background: "#f4d5d0", color: "#a53e34" }}
                  onClick={confirmDelete}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                >
                  <Trash2 size={15} />
                  Delete Photo
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FULL SCREEN IMAGE VIEWER */}

      <AnimatePresence>
        {selectedImage && (
          <motion.div className="gallery-viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedImage(null)}>
            <motion.button
              className="gallery-viewer-close"
              onClick={() => setSelectedImage(null)}
              aria-label="Close image preview"
              whileHover={{ rotate: 90, scale: 1.1 }}
            >
              <X size={21} />
            </motion.button>

            {filteredImages.length > 1 && (
              <>
                <motion.button
                  className="gallery-viewer-nav gallery-viewer-prev"
                  onClick={(event) => {
                    event.stopPropagation();
                    navigateViewer(-1);
                  }}
                  aria-label="Previous image"
                  whileHover={{ scale: 1.12, x: -4 }}
                >
                  <ChevronLeft size={23} />
                </motion.button>

                <motion.button
                  className="gallery-viewer-nav gallery-viewer-next"
                  onClick={(event) => {
                    event.stopPropagation();
                    navigateViewer(1);
                  }}
                  aria-label="Next image"
                  whileHover={{ scale: 1.12, x: 4 }}
                >
                  <ChevronRight size={23} />
                </motion.button>
              </>
            )}

            <div className="gallery-viewer-image-wrap" onClick={(event) => event.stopPropagation()}>
              <AnimatePresence mode="wait">
                <motion.img
                  key={selectedImage.id}
                  src={selectedImage.url}
                  alt={selectedImage.title || ""}
                  className="gallery-viewer-image"
                  initial={{ opacity: 0, scale: 0.88, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: -10 }}
                  transition={{ duration: 0.3 }}
                />
              </AnimatePresence>

              {selectedImage.title?.trim() ? (
                <motion.div
                  className="gallery-viewer-caption"
                  key={`caption-${selectedImage.id}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <h3>{selectedImage.title}</h3>
                </motion.div>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOAST */}

      <AnimatePresence>
        {toast && (
          <motion.div
            className="gallery-toast"
            initial={{ opacity: 0, y: 25, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
          >
            <Check size={17} />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}