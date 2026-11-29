import { SequencePreset, SingleSequenceRecipe, TestSession } from '../src/types/scada';
import fs from 'fs';
import path from 'path';
import { app } from 'electron';

export class DatabaseService {
  private dbFilePath: string = '';
  private presetsFilePath: string = '';
  private singleRecipesFilePath: string = '';
  private sessions: TestSession[] = [];
  private presets: SequencePreset[] = [];
  private singleRecipes: SingleSequenceRecipe[] = [];

  constructor() {
    try {
      const userDataPath = app ? app.getPath('userData') : process.cwd();
      this.dbFilePath = path.join(userDataPath, 'loadxsp_scada_history.json');
      this.presetsFilePath = path.join(userDataPath, 'loadxsp_scada_presets.json');
      this.singleRecipesFilePath = path.join(userDataPath, 'loadxsp_single_ps_recipes.json');
      this.loadData();
    } catch (err) {
      console.warn('Database initialization warning:', err);
      this.dbFilePath = path.join(process.cwd(), 'loadxsp_scada_history.json');
      this.presetsFilePath = path.join(process.cwd(), 'loadxsp_scada_presets.json');
      this.singleRecipesFilePath = path.join(process.cwd(), 'loadxsp_single_ps_recipes.json');
      this.loadData();
    }
  }

  private loadData() {
    try {
      if (fs.existsSync(this.dbFilePath)) {
        const raw = fs.readFileSync(this.dbFilePath, 'utf-8');
        this.sessions = JSON.parse(raw);
      } else {
        this.sessions = [];
        this.saveData();
      }

      if (fs.existsSync(this.presetsFilePath)) {
        const rawPresets = fs.readFileSync(this.presetsFilePath, 'utf-8');
        this.presets = JSON.parse(rawPresets);
      } else {
        this.presets = [];
        this.savePresetsData();
      }

      if (fs.existsSync(this.singleRecipesFilePath)) {
        const rawRecipes = fs.readFileSync(this.singleRecipesFilePath, 'utf-8');
        this.singleRecipes = JSON.parse(rawRecipes);
      } else {
        this.singleRecipes = [];
        this.saveSingleRecipesData();
      }
    } catch (err) {
      console.error('Failed to load DB file:', err);
      this.sessions = [];
      this.presets = [];
      this.singleRecipes = [];
    }
  }

  private saveData() {
    try {
      fs.writeFileSync(this.dbFilePath, JSON.stringify(this.sessions, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save DB file:', err);
    }
  }

  private savePresetsData() {
    try {
      fs.writeFileSync(this.presetsFilePath, JSON.stringify(this.presets, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save Presets file:', err);
    }
  }

  public getSessions(): TestSession[] {
    return [...this.sessions];
  }

  public saveSession(session: TestSession): boolean {
    const existingIndex = this.sessions.findIndex(s => s.id === session.id);
    if (existingIndex >= 0) {
      this.sessions[existingIndex] = session;
    } else {
      this.sessions.unshift(session); // Add newest at top
    }
    this.saveData();
    return true;
  }

  public deleteSession(id: string): boolean {
    this.sessions = this.sessions.filter(s => s.id !== id);
    this.saveData();
    return true;
  }

  public getPresets(): SequencePreset[] {
    return [...this.presets];
  }

  public savePreset(preset: SequencePreset): boolean {
    const idx = this.presets.findIndex(p => p.id === preset.id);
    if (idx >= 0) {
      this.presets[idx] = preset;
    } else {
      this.presets.unshift(preset);
    }
    this.savePresetsData();
    return true;
  }

  public deletePreset(id: string): boolean {
    this.presets = this.presets.filter(p => p.id !== id);
    this.savePresetsData();
    return true;
  }

  private saveSingleRecipesData() {
    try {
      fs.writeFileSync(this.singleRecipesFilePath, JSON.stringify(this.singleRecipes, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save Single PS Recipes file:', err);
    }
  }

  public getSingleRecipes(): SingleSequenceRecipe[] {
    return [...this.singleRecipes].sort((a, b) => a.name.localeCompare(b.name));
  }

  public saveSingleRecipe(recipe: Omit<SingleSequenceRecipe, 'id'> & { id?: string }): string {
    const id = recipe.id || `single_recipe_${Date.now()}`;
    const newRecipe: SingleSequenceRecipe = {
      id,
      name: recipe.name,
      description: recipe.description || '',
      cycles: recipe.cycles,
      steps: recipe.steps,
    };
    const index = this.singleRecipes.findIndex((r) => r.name === recipe.name);
    if (index >= 0) {
      this.singleRecipes[index] = newRecipe;
    } else {
      this.singleRecipes.unshift(newRecipe);
    }
    this.saveSingleRecipesData();
    return id;
  }

  public deleteSingleRecipe(recipeId: string): boolean {
    this.singleRecipes = this.singleRecipes.filter((r) => r.id !== recipeId);
    this.saveSingleRecipesData();
    return true;
  }
}
