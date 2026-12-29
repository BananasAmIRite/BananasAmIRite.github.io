import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { projectBlurbs } from './ProjectsPage';

/** The page of a single project, at /projects/<id> */
export default function ProjectPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const project = projectBlurbs.find((p) => p.id === id);
    if (!project?.projPage || !project.allowReadMore) return <Navigate to='/projects' replace />;

    return <>{project.projPage(() => navigate('/projects'), `PROJ-${project.id}`)}</>;
}
