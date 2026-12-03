import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLogout, useSession } from "../auth/session";
import { apiFetch } from "../services/api";
import HomeIcon from "../components/home/HomeIcons";
import usePageLoad from "../components/usePageLoad";
import { StatusPill, WorkspaceNotice, WorkspaceTable } from "../components/Workspace";
import "../styles/accommodation-workspace.css";

const endpoint = "/provider/accommodations/";
const sections = [
  ["Workspace", [["Overview", "compass"], ["Properties", "temple"], ["Rooms", "bed"], ["Availability", "calendar"], ["Bookings", "route"]]],
  ["Account", [["Verification", "check"], ["Profile", "people"]]],
];
const verificationCopy = {
  not_submitted: "Submit your owner profile for review to unlock property management.",
  pending: "Your application is waiting for administrator review.",
  approved: "Your account is approved for property management.",
  rejected: "Review the administrator’s feedback. Self-service resubmission is unavailable.",
  suspended: "Property operations are unavailable while your approval is suspended.",
};

function OwnerBadge({ name, email }) {
  const initials = (name || email || "Owner").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  return <div className="ao-account"><span className="ao-avatar" aria-hidden="true">{initials}</span>
    <div><strong>{name || email || "Property owner"}</strong><small>{name && email ? email : "Accommodation owner"}</small></div>
  </div>;
}

function OwnerLayout({ active, onSelect, user, children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  const toggle = useRef(null);
  const sidebar = useRef(null);
  const navId = useId();
  const logout = useLogout();
  const drawerOpen = narrow && drawer;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = event => {
      setNarrow(event.matches);
      setDrawer(false);
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (drawerOpen) sidebar.current?.querySelector("a")?.focus();
  }, [drawerOpen]);

  function toggleSidebar() {
    if (narrow) setDrawer(value => !value);
    else setCollapsed(value => !value);
  }

  function closeDrawer() {
    setDrawer(false);
    toggle.current?.focus();
  }

  return <div className="ao-frame" data-collapsed={collapsed} data-drawer={drawer} onKeyDown={event => {
    if (event.key === "Escape" && drawer) closeDrawer();
  }}>
    {drawer && <button type="button" tabIndex={-1} className="ao-scrim" aria-label="Close navigation" onClick={closeDrawer}/>}
    <aside className="ao-sidebar" id={navId} ref={sidebar}>
      <Link to="/" className="ao-brand" aria-label="TripMate home"><img src="/images/tripmate-logo.svg" alt="" width="38" height="38"/><span>TripMate</span></Link>
      <nav aria-label="Accommodation workspace">
        {sections.map(([label, pages]) => <div className="ao-nav-group" key={label}>
          <p>{label}</p>
          {pages.map(([page, icon]) => <button key={page} type="button" aria-label={page} title={page}
            aria-current={active === page ? "page" : undefined}
            onClick={() => { onSelect(page); if (drawer) closeDrawer(); }}>
            <HomeIcon name={icon}/><span>{page}</span>
          </button>)}
        </div>)}
      </nav>
      <div className="ao-sidebar-footer">
        <OwnerBadge name={user?.full_name} email={user?.email}/>
        <button type="button" className="ao-signout" onClick={logout} aria-label="Sign out" title="Sign out">
          <HomeIcon name="arrow"/><span>Sign out</span>
        </button>
      </div>
    </aside>
    <div className="ao-content">
      <header className="ao-topbar">
        <button ref={toggle} type="button" className="ao-toggle" aria-label="Toggle workspace navigation"
          aria-controls={navId} aria-expanded={narrow ? drawerOpen : !collapsed} onClick={toggleSidebar}><HomeIcon name="menu"/></button>
        <nav aria-label="Breadcrumb" className="ao-breadcrumb">
          <button type="button" onClick={() => onSelect("Overview")}>Accommodation</button><span aria-hidden="true">/</span><strong aria-current="page">{active}</strong>
        </nav>
        <OwnerBadge name={user?.full_name} email={user?.email}/>
      </header>
      <main className="ao-main" key={active}>{children}</main>
    </div>
  </div>;
}

function VerificationCard({ status, application, error, children }) {
  return <section className="ao-verification">
    <span className="ao-verification-icon"><HomeIcon name="check"/></span>
    <div><h2>Provider verification</h2>
      <p>{error || (status ? verificationCopy[status] || "Review your current application status." : "Checking your application…")}</p>
      {application?.review_notes && <p>{application.review_notes}</p>}
    </div>
    {status && <StatusPill status={status}/>}
    {children}
  </section>;
}

function PropertyCard({ property, onSelect }) {
  const [failed, setFailed] = useState(false);
  const photo = property.images?.[0]?.image_url || property.image_url;
  return <article className="ao-property">
    <div className="ao-property-media">
      {photo && !failed ? <img src={photo} alt={property.name} loading="lazy" onError={() => setFailed(true)}/> : <span><HomeIcon name="temple"/>No property photo</span>}
      <StatusPill status={property.is_active === true ? "active" : property.is_active === false ? "inactive" : "unknown"}/>
    </div>
    <div className="ao-property-body"><h3>{property.name}</h3>
      <p><HomeIcon name="pin"/>{property.address || "Location unavailable"}</p>
      <p>{property.accommodation_type?.name || property.accommodation_type_name || "Property type unavailable"}</p>
      <button type="button" className="ao-text-action" onClick={() => onSelect(property)}>Manage Property <HomeIcon name="arrow"/></button>
    </div>
  </article>;
}

function RoomOperations({ properties, availability }) {
  const [property, setProperty] = useState("");
  const [rooms, setRooms] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const load = useCallback(async signal => {
    if (!property) return;
    try {
      const data = await apiFetch(endpoint + property + "/room-types", { signal });
      if (!Array.isArray(data?.room_types)) throw new Error("Invalid room types response.");
      if (!signal.aborted) setRooms(data.room_types);
    } catch (error) {
      if (!signal.aborted) { setFailed(true); setMessage(error.message); }
    }
  }, [property]);
  const reload = usePageLoad(load);
  async function save(event) {
    event.preventDefault();
    if (busy || !property) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const payload = availability ? [{
      room_type_id: Number(fields.get("room")), date: fields.get("date"),
      available_rooms: Number(fields.get("stock")),
      price_override: fields.get("price") === "" ? null : Number(fields.get("price")),
    }] : {
      name: String(fields.get("name")).trim(), max_adults: Number(fields.get("guests")),
      max_guests: Number(fields.get("guests")), base_price_per_night: Number(fields.get("price")),
      total_rooms: Number(fields.get("stock")),
    };
    setBusy(true);
    setMessage("");
    try {
      await apiFetch(endpoint + property + (availability ? "/room-availability" : "/room-types"), {
        method: availability ? "PUT" : "POST", body: JSON.stringify(payload),
      });
      form.reset();
      setFailed(false);
      setMessage("Saved.");
      await reload();
    } catch (error) {
      setFailed(true);
      setMessage(error.message);
    } finally { setBusy(false); }
  }
  return <section className="ao-panel">
    <h2>{availability ? "Room availability" : "Room types"}</h2>
    {message && <WorkspaceNotice tone={failed ? "error" : "success"}>{message}</WorkspaceNotice>}
    <label>Property<select value={property} disabled={busy} onChange={event => {
      setRooms([]); setMessage(""); setProperty(event.target.value);
    }}><option value="">Choose a property</option>{properties.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {property && <form className="ao-form" key={property} onSubmit={save}>
      {availability ? <>
        <label>Room type<select name="room" required><option value="">Choose a room</option>
          {rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
        </select></label>
        <label>Date<input type="date" name="date" required /></label>
      </> : <>
        <label>Room type name<input name="name" required /></label>
        <label>Guest capacity<input name="guests" type="number" min="1" required /></label>
      </>}
      <label>{availability ? "Available rooms" : "Total rooms"}<input name="stock" type="number" min={availability ? 0 : 1} required /></label>
      <label>{availability ? "Price override (optional, LKR)" : "Nightly price (LKR)"}<input name="price" type="number" min="0" step="0.01" required={!availability} /></label>
      <button className="ao-primary" disabled={busy}>Save {availability ? "availability" : "room type"}</button>
    </form>}
    {!availability && property && rooms.length > 0 && <WorkspaceTable rows={rooms} columns={[
      { label: "Room", value: room => room.name },
      { label: "Nightly price", value: room => room.currency + " " + room.base_price_per_night },
      { label: "Inventory", value: room => room.total_rooms },
    ]} />}
  </section>;
}

export default function AccommodationOwnerDashboard() {
  const { user } = useSession();
  const [active, setActive] = useState("Overview");
  const [verification, setVerification] = useState(null);
  const [verificationError, setVerificationError] = useState("");
  const [properties, setProperties] = useState(null);
  const [propertyError, setPropertyError] = useState("");
  const [roomCount, setRoomCount] = useState(null);
  const [roomError, setRoomError] = useState(false);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const application = verification?.application;
  const status = verification && (application?.status || "not_submitted");
  const approved = status === "approved" && !verificationError;
  const loadVerification = useCallback(async signal => {
    setVerificationError("");
    try { setVerification(await apiFetch("/provider/verification", { signal })); }
    catch (error) { if (!signal.aborted) setVerificationError(error.message); }
  }, []);
  const refreshVerification = usePageLoad(loadVerification);

  const loadProperties = useCallback(async signal => {
    if (!approved) return;
    setPropertyError("");
    setRoomCount(null);
    setRoomError(false);
    let records;
    try {
      const data = await apiFetch(endpoint, { signal });
      if (!Array.isArray(data?.accommodations)) throw new Error("The property service returned an invalid response.");
      records = data.accommodations;
      setProperties(records);
    } catch (error) {
      if (!signal.aborted) setPropertyError(error.message);
      return;
    }
    try {
      let total = 0;
      for (const property of records) {
        const data = await apiFetch(`${endpoint}${encodeURIComponent(property.id)}/room-types`, { signal });
        if (!Array.isArray(data?.room_types)) throw new Error("Invalid room types response.");
        total += data.room_types.length;
      }
      if (!signal.aborted) setRoomCount(total);
    } catch {
      if (!signal.aborted) setRoomError(true);
    }
  }, [approved]);
  const refreshProperties = usePageLoad(loadProperties);

  function select(page) {
    setCreating(false); setSelected(null); setFormError(""); setSuccess(""); setActive(page);
  }

  function propertyAction() {
    select(approved ? "Properties" : "Verification");
    setCreating(approved);
  }

  async function submit(event, verificationSubmission) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = fields.get("name")?.trim();
    const address = fields.get("address")?.trim();
    if (!verificationSubmission && (!approved || !name || !address)) {
      setFormError("An approved account, property name and address are required.");
      return;
    }
    setBusy(true); setFormError(""); setSuccess("");
    try {
      const result = await apiFetch(verificationSubmission ? "/provider/verification" : endpoint, {
        method: "POST",
        body: JSON.stringify(verificationSubmission ? {} : {
          name, address, description: fields.get("description")?.trim() || null,
        }),
      });
      if (verificationSubmission) {
        setVerification(result);
        setSuccess("Application submitted.");
      } else {
        setCreating(false);
        setSuccess("Property added.");
        refreshProperties();
      }
    } catch (error) { setFormError(error.message); }
    finally { setBusy(false); }
  }

  const showProperties = approved && !propertyError;
  const availableStats = [
    ["Total Properties", "temple", showProperties ? properties?.length : null, propertyError && approved ? "Could not load" : approved ? "Owned listings" : "Verification required"],
    ["Room Types", "bed", showProperties ? roomCount : null, roomError || (propertyError && approved) ? "Could not load" : approved ? "Across your properties" : "Verification required"],
    ["Available Rooms", "calendar", null, "Live availability unavailable"],
    ["Upcoming Bookings", "route", null, "Booking feed unavailable"],
  ];

  function manageProperty(property) {
    select("Properties");
    setSelected(property);
  }

  return <OwnerLayout active={active} user={user} onSelect={select}>
    {active === "Overview" ? <>
      <div className="ao-welcome"><p>Accommodation workspace</p><h1>{user?.full_name?.trim() ? `Welcome, ${user.full_name.trim().split(/\s+/)[0]}.` : "Welcome to your workspace."}</h1></div>
      <section className="ao-banner">
        <div><h2>Extraordinary stays<br/>start with you.</h2>
          <p>Manage your properties and create memorable experiences.</p>
          <button type="button" className="ao-primary" onClick={propertyAction}>
            {approved ? "Add Property" : "View verification"} <HomeIcon name="arrow"/>
          </button>
        </div>
      </section>
      <VerificationCard status={status} application={application} error={verificationError}>
        <button type="button" className="ao-text-action" onClick={() => select("Verification")}>View details <HomeIcon name="arrow"/></button>
      </VerificationCard>
      <section className="ao-stats" aria-label="Property statistics">
        {availableStats.map(([label, icon, value, note], index) => <article key={label}>
          <span className="ao-stat-icon"><HomeIcon name={icon}/></span>
          <h2>{label}</h2>
          <strong>{value ?? (index < 2 && showProperties && (index === 0 ? !properties : !roomError) ? "…" : "—")}</strong>
          <p>{note}</p>
        </article>)}
      </section>
      <div className="ao-overview-grid">
        <section className="ao-panel">
          <div className="ao-panel-heading"><h2>My Properties</h2><button type="button" className="ao-text-action" onClick={() => select("Properties")}>View all <HomeIcon name="arrow"/></button></div>
          {!approved || !properties?.length || propertyError ? <div className="ao-empty">
            <span className="ao-stat-icon"><HomeIcon name="temple"/></span>
            <h3>{propertyError && approved ? "Properties couldn’t load" : !verification ? "Checking your workspace" : !approved ? "Unlock your property workspace" : !properties ? "Loading properties…" : "Your first property starts here"}</h3>
            <p>{propertyError && approved ? propertyError : !approved ? "View your verification status to see the next step." : !properties ? "Retrieving your owned properties." : "Add a property to start building your listing."}</p>
            <button type="button" className="ao-text-action" onClick={propertyError && approved ? refreshProperties : propertyAction}>
              {propertyError && approved ? "Retry" : approved ? "Add Property" : "View verification"} <HomeIcon name="arrow"/>
            </button>
          </div> : <div className="ao-properties">{properties.slice(0, 2).map(property => <PropertyCard key={property.id} property={property} onSelect={manageProperty}/>)}</div>}
        </section>
        <section className="ao-panel">
          <div className="ao-panel-heading"><h2>Recent Bookings</h2></div>
          <div className="ao-empty"><span className="ao-stat-icon"><HomeIcon name="calendar"/></span>
            <h3>Booking data unavailable</h3><p>The owner booking feed isn’t connected yet.</p></div>
        </section>
      </div>
    </> : <>
      <div className="ao-welcome"><h1>{active}</h1></div>
      {formError && <WorkspaceNotice tone="error">{formError}</WorkspaceNotice>}
      {success && <WorkspaceNotice tone="success">{success}</WorkspaceNotice>}
      {active === "Verification" && <section className="ao-panel">
        <VerificationCard status={status} application={application} error={verificationError}>
          <button type="button" className="ao-text-action" onClick={refreshVerification}>Refresh status</button>
        </VerificationCard>
        {status === "not_submitted" && !verificationError && <form className="ao-form" onSubmit={event => submit(event, true)}>
          <label className="ao-checkbox"><input type="checkbox" required/> Submit my signed-in provider profile for review.</label>
          <button type="submit" className="ao-primary" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>
        </form>}
      </section>}
      {active === "Properties" && <section className="ao-panel">
        <div className="ao-panel-heading"><h2>{creating ? "Add Property" : selected?.name || "Owned properties"}</h2>
          {approved && <button type="button" className="ao-text-action" onClick={() => { setSelected(null); setCreating(!creating); }}>{creating ? "Cancel" : "Add Property"}</button>}
        </div>
        {!approved ? <><WorkspaceNotice>Provider approval is required to manage properties.</WorkspaceNotice>
          <button type="button" className="ao-text-action" onClick={() => select("Verification")}>View verification</button></>
          : creating ? <form className="ao-form" onSubmit={event => submit(event, false)}>
            <label>Property name<input name="name" required/></label>
            <label>Address<input name="address" required/></label>
            <label>Description<textarea name="description" rows="4"/></label>
            <button type="submit" className="ao-primary" disabled={busy}>{busy ? "Saving…" : "Save property"}</button>
          </form> : selected ? <div>
            <p>{selected.address || "Location unavailable"}</p>{selected.description && <p>{selected.description}</p>}
            <button type="button" className="ao-text-action" onClick={() => setSelected(null)}>Back to properties</button>
          </div> : propertyError ? <><WorkspaceNotice tone="error">{propertyError}</WorkspaceNotice><button className="ao-text-action" onClick={refreshProperties}>Retry loading properties</button></>
          : properties ? <WorkspaceTable rows={properties} empty="No properties yet." columns={[
            { label: "Name", value: row => <button type="button" className="ao-text-action" onClick={() => setSelected(row)}>{row.name}</button> },
            { label: "Address", value: row => row.address || "—" },
            { label: "Listing", value: row => <StatusPill status={row.is_active === true ? "active" : row.is_active === false ? "inactive" : "unknown"}/> },
          ]}/> : <WorkspaceNotice>Loading properties…</WorkspaceNotice>}
      </section>}
      {active === "Profile" && <section className="ao-panel"><h2>Account details</h2>
        <dl className="workspace-details"><dt>Name</dt><dd>{user?.full_name || "—"}</dd><dt>Email</dt><dd>{user?.email || "—"}</dd><dt>Phone</dt><dd>{user?.phone || "—"}</dd><dt>Role</dt><dd>Accommodation owner</dd></dl>
      </section>}
      {approved && ["Rooms", "Availability"].includes(active) && <RoomOperations key={active} properties={properties || []} availability={active === "Availability"} />}
      {(active === "Bookings" || (!approved && ["Rooms", "Availability"].includes(active))) && <WorkspaceNotice>
        {approved ? "This workflow is planned for a later development phase." : "Complete provider verification before operational workflows can be enabled."}
      </WorkspaceNotice>}
    </>}
  </OwnerLayout>;
}
