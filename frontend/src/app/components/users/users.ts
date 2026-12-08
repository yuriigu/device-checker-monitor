import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { UserService } from '../../services/user.service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './users.html',
  styleUrl: './users.css',
})

export class UsersComponent implements OnInit {
  UsersComponent: FormGroup;
  isSubmitting = false;
  isEditing = false;
  private userId: number | null = null;

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.UsersComponent = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      role: ['', Validators.required],
    }, {validators: this.passwordMatchValidator});
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }

    this.userId = Number(id);
    this.isEditing = true;
    this.UsersComponent.get('password')?.clearValidators();
    this.UsersComponent.get('confirmPassword')?.clearValidators();
    this.UsersComponent.get('password')?.updateValueAndValidity();
    this.UsersComponent.get('confirmPassword')?.updateValueAndValidity();

    this.userService.getUser(this.userId).subscribe({
      next: (user) => this.UsersComponent.patchValue({
        name: user.name,
        email: user.email,
        role: user.role,
      }),
      error: (err: unknown) => console.error('Erro ao carregar usuário:', err),
    });
  }

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null{
    const password = control.get('password');
    const confirmPassword = control.get('confirmPassword');

    if(password && confirmPassword && password.value !== confirmPassword.value){
      confirmPassword.setErrors({mismatch: true});
      return {mismatch: true};
    }
    return null;
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.UsersComponent.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  fieldClass(fieldName: string): string {
    const base =
      'mt-1 block w-full rounded-md border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2';
    return this.isFieldInvalid(fieldName)
      ? `${base} border-red-500 focus:ring-red-500`
      : `${base} border-slate-700 focus:ring-amber-400`;
  }

  onSubmit() {
    if (this.UsersComponent.invalid) {
      this.UsersComponent.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;

    const formData = this.UsersComponent.getRawValue();
    delete formData.confirmPassword;

    const request = this.userId === null
      ? this.userService.createUser(formData)
      : this.userService.updateUser(this.userId, {
        name: formData.name,
        email: formData.email,
        role: formData.role,
      });

    request.subscribe({
      next: (response) => {
        console.log(this.isEditing ? 'Usuário atualizado com sucesso!' : 'Usuário criado com sucesso!', response);
        this.isSubmitting = false;
        if (this.isEditing) {
          this.router.navigate(['/inventario']);
        } else {
          this.UsersComponent.reset();
        }
      },
      error: (err) => {
        console.error('Erro ao salvar usuário:', err);
        this.isSubmitting = false;
      },
    });
  }

  onCancel() {
    if (this.isEditing) {
      this.router.navigate(['/inventario']);
      return;
    }
    this.UsersComponent.reset();
  }
}
