# When a project changes, the site changes

Standing instruction: every time a project is updated, finished or started, take notes, check its picture and words, and publish. A commit is a change; reading or running a project is not.

1. **Note.** Add a dated entry at the top of `notes/<id>.md` (`deskpet`, `atlas`, `cinematch`, `uec`, `hf3d`).
2. **Words.** Edit the project's entry in `app/projects.js`: `line` is the map label, `is` the opening sentence, `does` the list, `how` and `know` the rest. DeskPet's download links come from `VERSION` at the top.
3. **Picture.** `img/<id>.jpg`. Check it for other people's personal data and use sample data only.
4. **Look** at the map, the list and the CV page on a local server.
5. **Commit and push.** The site is live a minute later. A change is not finished until it is online.

A new project also needs a place on the map and something inside its block: `data/scene.json.gz` comes from the model builder on Riccardo's computer, and the scene goes in `app/acts.js`.

A checker on his computer reads each project after a commit and says when words or pictures here are out of date. It never edits or publishes; confirm what it says before using it.

Never publish `assets/cv/`. No custom domain.
