import {
    IOS_SDK_PACKAGE_MIN_VERSION,
    IOS_SDK_PACKAGE_URL,
} from "../helpers/iosConstants";

// Wires the Maestra iOS SDK Swift package into the app's Xcode project: one package reference on the
// project, one product dependency plus a Frameworks build-phase entry per extension target. Every step
// looks for what is already there first, so running prebuild again changes nothing.

interface PbxReference {
    value: string;
    comment?: string;
}

type PbxObject = Record<string, unknown>;

// The slice of the `xcode` package's PBXProject API used here; the package itself is untyped.
export interface PbxProjectLike {
    hash: { project: { objects: Record<string, unknown> } };
    generateUuid(): string;
}

export interface PackageProductLink {
    targetName: string;
    productName: string;
}

const PACKAGE_REFERENCE_COMMENT = 'XCRemoteSwiftPackageReference "ios-sdk"';

export function linkMaestraPackageProducts(project: PbxProjectLike, links: PackageProductLink[]): void {
    const packageUuid = findOrAddPackageReference(project);
    for (const link of links) {
        linkProduct(project, packageUuid, link);
    }
}

function findOrAddPackageReference(project: PbxProjectLike): string {
    const packages = section(project, "XCRemoteSwiftPackageReference");
    const wanted = normalizeRepositoryUrl(IOS_SDK_PACKAGE_URL);
    const existing = objectsOf(packages).find(([, pkg]) => normalizeRepositoryUrl(unquote(pkg.repositoryURL)) === wanted);

    const packageUuid = existing ? existing[0] : project.generateUuid();
    if (!existing) {
        packages[packageUuid] = {
            isa: "XCRemoteSwiftPackageReference",
            repositoryURL: `"${IOS_SDK_PACKAGE_URL}"`,
            requirement: { kind: "upToNextMajorVersion", minimumVersion: IOS_SDK_PACKAGE_MIN_VERSION },
        };
        packages[`${packageUuid}_comment`] = PACKAGE_REFERENCE_COMMENT;
    }

    const rootProject = objectsOf(section(project, "PBXProject"))[0]?.[1];
    if (!rootProject) {
        throw new Error("PBXProject not found in the Xcode project");
    }
    const packageReferences = referenceList(rootProject, "packageReferences");
    if (!packageReferences.some((ref) => ref.value === packageUuid)) {
        packageReferences.push({ value: packageUuid, comment: PACKAGE_REFERENCE_COMMENT });
    }
    return packageUuid;
}

function linkProduct(project: PbxProjectLike, packageUuid: string, { targetName, productName }: PackageProductLink): void {
    // Same identity rule as extension creation: a target whose name or product name matches is ours.
    const targetEntry = objectsOf(section(project, "PBXNativeTarget")).find(
        ([, t]) => unquote(t.name) === targetName || unquote(t.productName) === targetName
    );
    if (!targetEntry) {
        throw new Error(`Target ${targetName} not found in the Xcode project`);
    }
    const target = targetEntry[1];

    const dependencyUuid = findOrAddProductDependency(project, target, packageUuid, productName);

    const frameworksPhases = section(project, "PBXFrameworksBuildPhase");
    const phaseRef = referenceList(target, "buildPhases").find((ref) => isRecord(frameworksPhases[ref.value]));
    const phase = phaseRef ? frameworksPhases[phaseRef.value] : undefined;
    if (!isRecord(phase)) {
        throw new Error(`Target ${targetName} has no Frameworks build phase`);
    }

    const buildFiles = section(project, "PBXBuildFile");
    const phaseFiles = referenceList(phase, "files");
    const alreadyLinked = phaseFiles.some((ref) => {
        const buildFile = buildFiles[ref.value];
        return isRecord(buildFile) && unquote(buildFile.productRef) === dependencyUuid;
    });
    if (alreadyLinked) {
        return;
    }

    const buildFileUuid = project.generateUuid();
    const buildFileComment = `${productName} in Frameworks`;
    buildFiles[buildFileUuid] = { isa: "PBXBuildFile", productRef: dependencyUuid, productRef_comment: productName };
    buildFiles[`${buildFileUuid}_comment`] = buildFileComment;
    phaseFiles.push({ value: buildFileUuid, comment: buildFileComment });
}

function findOrAddProductDependency(
    project: PbxProjectLike,
    target: PbxObject,
    packageUuid: string,
    productName: string
): string {
    const dependencies = section(project, "XCSwiftPackageProductDependency");
    const targetDependencies = referenceList(target, "packageProductDependencies");
    const existing = targetDependencies.find((ref) => {
        const dependency = dependencies[ref.value];
        return isRecord(dependency) && unquote(dependency.productName) === productName;
    });
    if (existing) {
        return existing.value;
    }

    const dependencyUuid = project.generateUuid();
    dependencies[dependencyUuid] = {
        isa: "XCSwiftPackageProductDependency",
        package: packageUuid,
        package_comment: PACKAGE_REFERENCE_COMMENT,
        productName,
    };
    dependencies[`${dependencyUuid}_comment`] = productName;
    targetDependencies.push({ value: dependencyUuid, comment: productName });
    return dependencyUuid;
}

function section(project: PbxProjectLike, isa: string): PbxObject {
    const objects = project.hash.project.objects;
    const existing = objects[isa];
    if (isRecord(existing)) {
        return existing;
    }
    const created: PbxObject = {};
    objects[isa] = created;
    return created;
}

// Section entries without the `<uuid>_comment` siblings the parser keeps next to each object.
function objectsOf(pbxSection: PbxObject): [string, PbxObject][] {
    const result: [string, PbxObject][] = [];
    for (const [uuid, value] of Object.entries(pbxSection)) {
        if (!uuid.endsWith("_comment") && isRecord(value)) {
            result.push([uuid, value]);
        }
    }
    return result;
}

function referenceList(owner: PbxObject, key: string): PbxReference[] {
    const existing = owner[key];
    if (Array.isArray(existing) && existing.every(isReference)) {
        return existing;
    }
    if (existing !== undefined) {
        throw new Error(`Unexpected ${key} in the Xcode project`);
    }
    const created: PbxReference[] = [];
    owner[key] = created;
    return created;
}

function isRecord(value: unknown): value is PbxObject {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReference(value: unknown): value is PbxReference {
    return isRecord(value) && typeof value.value === "string";
}

// The parser keeps the quotes of quoted pbxproj strings.
function unquote(value: unknown): string | undefined {
    return typeof value === "string" ? value.replace(/^"(.*)"$/, "$1") : undefined;
}

function normalizeRepositoryUrl(url: string | undefined): string | undefined {
    return url?.trim().toLowerCase().replace(/\/+$/, "").replace(/\.git$/, "");
}
