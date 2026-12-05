import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { api, errorMessage } from "../lib/api";
import Avatar from "../components/Avatar";
import { photoOf, portfolioLink } from "../lib/user";
import SkillPicker from "../components/SkillPicker";

const MAX_PHOTO_MB = 5;

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [form, setForm] = useState({ name: "", experience: "", portfolio: "" });
  const [skills, setSkills] = useState([]);
  const [lookingFor, setLookingFor] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Fill the form with the saved profile once it has loaded.
  useEffect(() => {
    if (user && !loaded) {
      setForm({ name: user.name || "", experience: user.experience || "", portfolio: portfolioLink(user) });
      setSkills(user.skills || []);
      setLookingFor(user.lookingFor || []);
      setLoaded(true);
    }
  }, [user, loaded]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose an image file (JPG or PNG).");
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) return toast.error(`Photo must be under ${MAX_PHOTO_MB} MB.`);
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = "Enter your full name.";
    if (!skills.length) e.skills = "Add at least one skill you can offer.";
    if (form.experience && !/^\d{1,2}$/.test(String(form.experience).trim())) e.experience = "Enter a whole number of years, like 2.";
    if (form.portfolio && !/^https?:\/\/\S+\.\S+/.test(form.portfolio.trim())) e.portfolio = "Start the link with https://";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const firstTime = !user?.verified;
    const body = new FormData();
    body.append("name", form.name.trim());
    body.append("experience", String(form.experience).trim());
    body.append("portfolio", form.portfolio.trim());
    body.append("skills", JSON.stringify(skills));
    body.append("lookingFor", JSON.stringify(lookingFor));
    if (photo) body.append("photo", photo);

    setSaving(true);
    try {
      const { data } = await api.post("/users/create-profile", body);
      setUser(data.user);
      setPhoto(null);
      toast.success(firstTime ? "Profile saved. You're now visible to other members." : "Profile saved.");
      if (firstTime) navigate("/exchange");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save your profile."));
    } finally {
      setSaving(false);
    }
  };

  const Err = ({ name }) =>
    errors[name] ? (
      <p className="field-error">
        <AlertCircle aria-hidden="true" /> {errors[name]}
      </p>
    ) : null;

  return (
    <div className="page container narrow">
      <div className="page-head">
        <div>
          <h1 className="page-title">{user?.verified ? "Edit profile" : "Set up your profile"}</h1>
          <p>This is what other members see when they look for someone to trade with.</p>
        </div>
      </div>

      <form className="profile-form" onSubmit={save} noValidate>
        <section className="panel form-section">
          <div className="form-section-intro">
            <h2 className="panel-title">About you</h2>
            <p className="muted small">Your name and photo appear on your card in search.</p>
          </div>
          <div className="stack">
            <div className="photo-row">
              <Avatar name={form.name || user?.name} src={preview || photoOf(user)} size={88} />
              <div className="stack-tight">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                  <Camera /> {preview || photoOf(user) ? "Change photo" : "Upload photo"}
                </button>
                <span className="field-hint">JPG or PNG, up to {MAX_PHOTO_MB} MB.</span>
                <input ref={fileRef} type="file" accept="image/*" onChange={pickPhoto} hidden />
              </div>
            </div>
            <div className="field">
              <label htmlFor="name">Full name</label>
              <input id="name" name="name" className="input" value={form.name} onChange={update} maxLength={60}
                aria-invalid={errors.name ? "true" : undefined} />
              <Err name="name" />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" value={user?.email || ""} disabled />
              <span className="field-hint">Your email is confirmed and can't be changed here.</span>
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="experience">Years of experience</label>
                <input id="experience" name="experience" className="input" inputMode="numeric" placeholder="e.g. 2"
                  value={form.experience} onChange={update} maxLength={2} aria-invalid={errors.experience ? "true" : undefined} />
                <Err name="experience" />
              </div>
              <div className="field">
                <label htmlFor="portfolio">Portfolio link <span className="muted">(optional)</span></label>
                <input id="portfolio" name="portfolio" className="input" placeholder="https://behance.net/you"
                  value={form.portfolio} onChange={update} aria-invalid={errors.portfolio ? "true" : undefined} />
                <Err name="portfolio" />
              </div>
            </div>
          </div>
        </section>

        <section className="panel form-section">
          <div className="form-section-intro">
            <h2 className="panel-title">Skills you offer</h2>
            <p className="muted small">What can you do for someone else? Be specific: "React landing pages" beats "coding".</p>
          </div>
          <div className="stack">
            <SkillPicker id="skills" value={skills} onChange={setSkills} variant="offer" placeholder="e.g. Logo design" />
            <Err name="skills" />
          </div>
        </section>

        <section className="panel form-section">
          <div className="form-section-intro">
            <h2 className="panel-title">Skills you want</h2>
            <p className="muted small">We use this to highlight people who are a good swap for you.</p>
          </div>
          <SkillPicker id="lookingFor" value={lookingFor} onChange={setLookingFor} variant="want" placeholder="e.g. Video editing" />
        </section>

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="spinner" aria-hidden="true" /> : null}
            {saving ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
